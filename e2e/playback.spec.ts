import { expect, test } from "./fixtures";

// Playback (step 16). Three one-tick pictures at 8 per second last 0.375 s.

test.beforeEach(async ({ studio }) => {
  await studio.withoutCamera();   // playing over the live camera is checked in stage.spec.ts
  await studio.open();
  await studio.seedPictures(3);
});

test("Play shows the animation on the stage and stops at the end when not looping @smoke", async ({ studio, page }) => {
  await studio.picture(1).click();
  for (let i = 0; i < 7; i++) await page.keyboard.press("]");   // picture 1 lasts 8 ticks: the whole thing plays for 1.25 s
  await page.keyboard.press("Escape");                         // nothing selected: play from the start
  await page.getByRole("button", { name: "Playback options" }).click();   // speed and loop are in a dropdown
  const loop = page.getByRole("checkbox", { name: /^Loop/ });
  await expect(loop).toBeChecked();   // looping is on by default
  await loop.uncheck();
  await page.keyboard.press("Escape");   // close the options
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.locator(".stage-picture")).toBeVisible();
  await expect(page.locator(".playhead.is-playing")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible({ timeout: 3000 });   // it ended by itself
  await expect(page.locator(".playhead.is-playing")).toHaveCount(0);
  await expect(studio.selected()).toHaveCount(0);   // back to the start for the next Play
});

test("Enter plays and pauses; pausing selects the picture it stopped on", async ({ studio, page }) => {
  await studio.track().focus();
  await page.keyboard.press("Escape");   // nothing selected: play from the start
  const playSize = await page.getByRole("button", { name: "Play", exact: true }).boundingBox();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  const pauseSize = await page.getByRole("button", { name: "Pause" }).boundingBox();
  expect([pauseSize?.width, pauseSize?.height]).toEqual([playSize?.width, playSize?.height]);   // the button doesn't change size
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(studio.selected()).toHaveCount(1);
});

test("the speed control changes how fast it plays, scaling the timeline; undo puts it back", async ({ studio, page }) => {
  await page.getByRole("button", { name: "Playback options" }).click();
  const speed = page.getByRole("slider", { name: "Speed" });
  await expect(speed).toHaveAttribute("aria-valuetext", "8 pictures per second");
  await speed.fill("4");   // the fastest: 15
  await expect(speed).toHaveAttribute("aria-valuetext", "15 pictures per second");
  await expect.poll(() => studio.widthOf(studio.picture(1))).toBeCloseTo(160 / 15, 0);   // a tick is narrower
  await expect(studio.undoButton()).toHaveAttribute("title", "Undo: Change speed");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(speed).toHaveAttribute("aria-valuetext", "8 pictures per second");
});

test("dragging along the ruler scrubs: the picture under the pointer is selected", async ({ studio, page }) => {
  const ruler = (await page.locator(".ruler").boundingBox())!;
  const second = (await studio.picture(2).boundingBox())!;
  await page.mouse.move(second.x + 5, ruler.y + ruler.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect(studio.picture(2)).toHaveAttribute("aria-selected", "true");
  // The playhead: a block over that whole picture.
  const playhead = (await page.locator(".playhead").boundingBox())!;
  const picked = (await studio.picture(2).boundingBox())!;
  expect(Math.abs(playhead.x - picked.x)).toBeLessThan(8);
  expect(playhead.width).toBeGreaterThanOrEqual(picked.width);
  expect(playhead.width).toBeLessThan(picked.width + 12);
});

test("the loop setting is remembered after a reload", async ({ page }) => {
  await page.getByRole("button", { name: "Playback options" }).click();
  await page.getByRole("checkbox", { name: /^Loop/ }).uncheck();
  await page.reload();
  await page.getByRole("button", { name: "Playback options" }).click();
  await expect(page.getByRole("checkbox", { name: /^Loop/ })).not.toBeChecked();
});

// Play is never greyed out: in a new animation, with nothing to play yet, it's there to press,
// and pressing it does nothing.
test("in a new animation, Play can be pressed and does nothing", async ({ studio, page }) => {
  await studio.open();   // a new animation, no pictures
  const play = page.getByRole("button", { name: "Play", exact: true });
  await expect(play).toBeEnabled();
  await play.click();
  await expect(play).toBeVisible();   // still Play, not Pause
  await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0);
});

test("Play leaves a skipped picture out: the playhead goes straight from the picture before it to the one after", async ({ studio, page }) => {
  // Three one-tick pictures: each on screen for 125 ms, so the playhead would be seen on picture 2.
  await studio.picture(2).click();
  await expect(studio.selected()).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Skip picture 2 when playing" }).click();
  await page.keyboard.press("Escape");                  // nothing selected: play from the start
  await page.getByRole("button", { name: "Playback options" }).click();
  await page.getByRole("checkbox", { name: /^Loop/ }).uncheck();
  await page.keyboard.press("Escape");

  // Where the playhead's middle is, every frame, as a share across picture 2 (in it: between 0 and 1).
  await page.evaluate(() => {
    const seen: number[] = [];
    (window as unknown as { seen: number[] }).seen = seen;
    const box = document.querySelectorAll("[role=listbox][aria-label=Pictures] [role=option]")[1].getBoundingClientRect();
    const look = () => {
      const head = document.querySelector(".playhead.is-playing");
      if (head) { const { left, width } = head.getBoundingClientRect(); seen.push((left + width / 2 - box.left) / box.width); }   // its middle
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: number[] }).seen.some((at) => at >= 1))).toBe(true);   // reached picture 3 (a quarter of a second in all)
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();   // and ended by itself
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length).toBeGreaterThan(5);
  expect(seen.filter((at) => at >= 0 && at < 1)).toEqual([]);   // never on picture 2
  expect(seen.some((at) => at < 0)).toBe(true);                 // on picture 1,
  expect(seen.some((at) => at >= 1)).toBe(true);                // then on picture 3
});
