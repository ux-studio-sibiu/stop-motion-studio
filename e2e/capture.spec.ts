import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// The capture view (step 34): what a touch screen narrower than 1300 px gets at /studio. The camera
// full size, a big button to take pictures, the pictures in a strip at the bottom; tap one to see
// it, long-press it to delete it; Play; Share; a swipe back to the projects. No Undo or back button. Here on a phone held sideways (Chromium's touch emulation).

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
test.skip(({ browserName }) => browserName !== "chromium", "Touch emulation (isMobile) is Chromium's.");

const strip = (page: Page) => page.getByRole("listbox", { name: "Pictures" });

test("a touch screen opens the capture view; the camera takes pictures, newest at the end of the strip, after a reload too @smoke", async ({ studio, page }) => {
  await studio.open();
  await expect(page.getByRole("tab", { name: "Camera" })).toHaveCount(0);   // not the full studio
  const take = page.getByRole("button", { name: "Take a picture" });
  const turnOn = page.getByRole("button", { name: "Turn on camera" });
  await expect(turnOn.or(take)).toBeVisible();
  if (await turnOn.isVisible()) await turnOn.click();
  await expect(take).toBeEnabled({ timeout: 15_000 });

  for (let i = 1; i <= 3; i++) {
    await take.click();
    await expect(studio.pictures()).toHaveCount(i);
  }
  await expect(studio.picture(3)).toBeInViewport();   // the newest in view

  await page.reload();
  await expect(studio.pictures()).toHaveCount(3);
});

test("a wireless remote takes pictures: a clicker's Tab or Page Down, a phone camera remote's Enter or Volume Up", async ({ studio, page }) => {
  await studio.open();
  const take = page.getByRole("button", { name: "Take a picture" });
  const turnOn = page.getByRole("button", { name: "Turn on camera" });
  await expect(turnOn.or(take)).toBeVisible();
  if (await turnOn.isVisible()) await turnOn.click();
  await expect(take).toBeEnabled({ timeout: 15_000 });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());   // as after a tap on the stage: nothing has the keyboard
  let count = 0;
  for (const key of ["Tab", "PageDown", "Enter", "AudioVolumeUp"]) {
    await page.keyboard.press(key);
    await expect(studio.pictures()).toHaveCount(++count);
    await expect(take).toBeEnabled();   // ready for the next
  }
  await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0);   // Enter took a picture, it didn't play
});

test("with the camera off, a remote's keys are left to the screen: Enter presses the button just tapped", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(3);
  await page.getByRole("button", { name: "Play" }).click();
  await page.getByRole("button", { name: "Pause" }).click();   // tapped: Play has the keyboard
  await expect(page.getByRole("button", { name: "Play" })).toBeFocused();
  await page.keyboard.press("Enter");                   // no camera to take a picture: Enter is the button's
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();   // the keyboard wasn't taken away
  await expect(studio.pictures()).toHaveCount(3);
});

test("a tapped picture shows on the stage; a long press opens its menu, whose Delete takes it out; the big button goes back to the camera", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(3);
  await expect(page.getByRole("button", { name: "Delete picture" })).toHaveCount(0);   // no Delete button on the screen
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);   // nor Undo

  await studio.picture(2).click();
  await expect(studio.picture(2)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".stage-picture")).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);   // a tap shows it, no menu

  await studio.longPress(studio.picture(3));
  const menu = page.getByRole("menu", { name: "Picture 3" });
  await expect(menu).toBeVisible();
  await expect(studio.picture(3)).toHaveAttribute("aria-selected", "true");   // shown too
  await menu.getByRole("menuitem", { name: "Delete picture" }).click();
  await expect(studio.pictures()).toHaveCount(2);
  await expect(menu).toHaveCount(0);
  await expect(studio.picture(2)).toHaveAttribute("aria-selected", "true");   // the one before, now the last, shown

  await studio.longPress(studio.picture(1));
  await expect(page.getByRole("menu")).toBeVisible();
  await page.mouse.click(400, 100);   // a press anywhere else closes it
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(studio.pictures()).toHaveCount(2);
  await expect(studio.picture(1)).toHaveAttribute("aria-selected", "true");   // the long-pressed one stays shown

  // The big button, while a picture is shown, goes back to the camera.
  await page.getByRole("button", { name: "Back to the camera" }).click();
  await expect(page.getByRole("button", { name: "Take a picture" })).toBeVisible();
  await expect(strip(page).getByRole("option", { selected: true })).toHaveCount(0);
});

test("a held picture dragged along the strip moves there; dropped where it was, nothing changes", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(4);
  const before = await studio.order();
  const first = (await studio.picture(1).boundingBox())!;
  const third = (await studio.picture(3).boundingBox())!;

  // Hold picture 1, then drag it past the middle of picture 3: it lands after it.
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await expect(page.getByRole("menu")).toBeVisible();   // held: its menu
  for (let step = 1; step <= 10; step++) await page.mouse.move(first.x + first.width / 2 + ((third.x + third.width * 0.75 - first.x - first.width / 2) * step) / 10, first.y + first.height / 2);
  await expect(page.getByRole("menu")).toHaveCount(0);   // dragging instead
  await expect(page.locator(".drop-marker")).toBeVisible();
  await page.mouse.up();
  await expect.poll(() => studio.order()).toEqual([before[1], before[2], before[0], before[3]]);

  // With a finger: held, then dragged to the end (the strip mustn't scroll instead).
  const finger = await studio.finger();
  const one = (await studio.picture(1).boundingBox())!;
  const last = (await studio.picture(4).boundingBox())!;
  const y = one.y + one.height / 2;
  const order = await studio.order();
  await finger.down(one.x + one.width / 2, y);
  await page.waitForTimeout(700);
  for (let step = 1; step <= 10; step++) await finger.move(one.x + one.width / 2 + ((last.x + last.width * 0.9 - one.x - one.width / 2) * step) / 10, y);
  await finger.up();
  await expect.poll(() => studio.order()).toEqual([order[1], order[2], order[3], order[0]]);

  // Held and let go without moving: the order stays.
  const moved = await studio.order();
  await studio.longPress(studio.picture(2));
  await expect(page.getByRole("menu")).toBeVisible();
  expect(await studio.order()).toEqual(moved);
});

test("the safe zone shows on the stage, its four lines across the picture, and can't be moved here", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(1);
  await studio.picture(1).click();
  await expect(page.locator(".nsc-capture-view .safe-zone .edge")).toHaveCount(4);   // the default zone: all four sides cut
  await expect(page.locator(".nsc-capture-view .safe-zone .edge.is-top")).toHaveAttribute("x2", "1280");   // right across
  await page.keyboard.down("Shift");
  await expect(page.locator(".safe-zone-handle")).toHaveCount(0);   // seen here, moved in the full studio
  await page.keyboard.up("Shift");
});

test("Play plays the animation on the stage and pauses; see-through is a switch under the cog", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(4);
  await page.getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  // See-through is under the cog, with the other options.
  await page.getByRole("button", { name: "Options" }).click();
  const seeThrough = page.getByRole("group", { name: "Options" }).getByRole("button", { name: "See-through" });
  await expect(seeThrough).toHaveAttribute("aria-pressed", "false");
  await seeThrough.click();
  await expect(seeThrough).toHaveAttribute("aria-pressed", "true");
});

test("Share hands over a backup to finish on a computer, or the video (a download where there's no share sheet)", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(2);
  await page.getByRole("button", { name: "Options" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("group", { name: "Options" }).getByRole("button", { name: /Share to finish on a computer/ }).click();
  const backup = await downloading;
  expect(backup.suggestedFilename()).toBe("My animation.zip");
  expect((await readFile((await backup.path())!)).length).toBeGreaterThan(0);
  await expect(page.getByRole("status").filter({ hasText: "Saved My animation.zip" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Saved My animation.zip" })).toHaveCount(0, { timeout: 10_000 });   // goes by itself

  // And the video, to watch or send on.
  await page.getByRole("button", { name: "Options" }).click();
  const saving = page.waitForEvent("download");
  await page.getByRole("group", { name: "Options" }).getByRole("button", { name: /^Share as (MP4|WebM)$/ }).click();
  expect((await saving).suggestedFilename()).toMatch(/^My animation\.(mp4|webm)$/);
});

test("?view=studio opens the full studio on a touch screen too", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await page.goto(`${page.url()}&view=studio`);
  await expect(page.getByRole("tab", { name: "Camera" })).toBeVisible();
});

test("?view=capture stays picked when a new animation is made, on a computer too", async ({ studio, page }) => {
  await studio.withoutCamera();
  await page.goto("/studio?view=capture");
  await expect(page).toHaveURL(/\?project=[^&]+&view=capture$/);
  await expect(page.getByRole("button", { name: "Take a picture" })).toBeVisible();   // the capture view's big button
  await expect(page.getByRole("tab", { name: "Camera" })).toHaveCount(0);
});

test("no back button: a swipe to the right slides the screen away to the projects (a short one jumps back), and so does the cog's All projects", async ({ studio, page, projects }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(1);   // kept: the projects page lets go of an animation with no pictures
  const animation = page.url();
  await expect(page.getByRole("link", { name: "All projects" })).toHaveCount(0);   // only in the cog's list
  const finger = await studio.finger();   // across the stage, 150 px down
  const moved = () => page.locator(".nsc-capture-view").evaluate((element) => (element as HTMLElement).style.transform);

  // A short swipe: the screen follows the finger, in jumps, then jumps back; nowhere to go.
  await finger.down(120, 150);
  for (let x = 140; x <= 220; x += 20) await finger.move(x, 150);
  expect(await moved()).toBe("translateX(80px)");   // 100 px, in 40 px jumps
  await finger.up();
  expect(await moved()).toBe("");
  await expect(page).toHaveURL(/project=/);

  // A long one: off the screen, onto the projects page.
  await finger.down(120, 150);
  for (let x = 160; x <= 520; x += 40) await finger.move(x, 150);
  const far = Number(/translateX\((\d+)px\)/.exec(await moved())?.[1]);
  expect(far).toBeGreaterThanOrEqual(360);   // about the 400 px the finger went
  expect(far % 40).toBe(0);                  // in whole jumps
  await finger.up();
  await expect(page).toHaveURL(/\/$/);
  await expect(projects.newButton()).toBeVisible();

  await page.goto(animation);
  await page.getByRole("button", { name: "Options" }).click();
  await page.getByRole("group", { name: "Options" }).getByRole("link", { name: "All projects" }).click();
  await expect(projects.newButton()).toBeVisible();
});

test("a finger drags the strip along (no picture opened by it); with little in it, a drag goes nowhere", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(2);
  const finger = await studio.finger();
  const scroller = page.locator(".capture-strip .strip");
  const box = (await scroller.boundingBox())!;
  const y = box.y + box.height / 2;
  const drag = (from: number, to: number) => finger.drag([from, y], [to, y]);

  // Two pictures: nothing to scroll; the drag stays here.
  await drag(box.x + 300, box.x + 600);
  await expect(page).toHaveURL(/project=/);
  await expect(studio.pictures()).toHaveCount(2);

  // Many: the strip follows the finger, and the picture under it isn't opened.
  await studio.seedPictures(14);
  const at = () => scroller.evaluate((element) => element.scrollLeft);
  await scroller.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
  const before = await at();
  await drag(box.x + 200, box.x + 500);   // to the right: back towards the start
  await expect.poll(at).toBeLessThan(before - 200);
  await expect(page.getByRole("listbox", { name: "Pictures" }).getByRole("option", { selected: true })).toHaveCount(0);
});

test("the view fits the screen exactly, sideways and upright, and a pinch never zooms it", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(30);   // a full strip: still nothing past the screen's edge
  for (const size of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await expect(strip(page)).toBeVisible();
    const fit = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, scale: visualViewport!.scale }));
    expect(fit).toEqual({ ...size, scale: 1 });
  }

  // Two fingers pinching apart on the stage: no zoom.
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", spread: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 195 - spread, y: 300, id: 1 }, { x: 195 + spread, y: 300, id: 2 }] });
  await touch("touchStart", 20);
  for (const spread of [40, 70, 100, 130]) await touch("touchMove", spread);
  await touch("touchEnd", 0);
  expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);

  // Safari's own pinch (its gesture events, which Chromium doesn't send): stopped too.
  expect(await page.evaluate(() => !document.body.dispatchEvent(new Event("gesturestart", { bubbles: true, cancelable: true })))).toBe(true);
});

test("held upright, a new animation is upright: the frame as wide as the screen, the pictures 720 × 1280; turned sideways later, it stays upright", async ({ studio, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await studio.open();
  const frame = page.locator(".nsc-capture-view .stage-frame");
  await expect.poll(async () => { const box = (await frame.boundingBox())!; return [Math.round(box.width), Math.round(box.height)]; }).toEqual([387, 688]);   // 9:16, in whole pixels (43 x 9 by 43 x 16)

  const take = page.getByRole("button", { name: "Take a picture" });
  const turnOn = page.getByRole("button", { name: "Turn on camera" });
  await expect(turnOn.or(take)).toBeVisible();
  if (await turnOn.isVisible()) await turnOn.click();
  await expect(take).toBeEnabled({ timeout: 15_000 });
  await take.click();
  await expect(studio.pictures()).toHaveCount(1);
  await studio.picture(1).click();
  await expect(page.locator(".nsc-capture-view .stage-picture")).toHaveAttribute("width", "720");
  await expect(page.locator(".nsc-capture-view .stage-picture")).toHaveAttribute("height", "1280");

  await page.setViewportSize({ width: 844, height: 390 });   // with a picture in it, it keeps its shape
  await expect.poll(async () => { const box = (await frame.boundingBox())!; return box.height > box.width; }).toBe(true);
});

test("on a phone set to dark mode it stays light: white graph paper with dark lines, as on the desktop", async ({ studio, page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await studio.withoutCamera();
  await studio.open();
  const view = page.locator(".nsc-capture-view");
  await expect(view).toBeVisible();
  await expect(view).toHaveCSS("background-color", "rgb(238, 238, 238)");   // --color-studio, light
  expect(await view.evaluate((element) => getComputedStyle(element, "::before").backgroundColor)).toBe("rgb(31, 36, 51)");   // the lines in dark ink
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(251, 247, 240)");   // and round it
});

test("the camera fills the screen, dimmed round the frame, which shows exactly the picture it takes; a picture shown has none round it", async ({ studio, page }, testInfo) => {
  await studio.open();
  const take = page.getByRole("button", { name: "Take a picture" });
  const turnOn = page.getByRole("button", { name: "Turn on camera" });
  await expect(turnOn.or(take)).toBeVisible();
  if (await turnOn.isVisible()) await turnOn.click();
  await expect(take).toBeEnabled({ timeout: 15_000 });
  const frame = page.locator(".nsc-capture-view .stage-frame");
  const around = page.locator(".camera-surround video");
  // Sideways, the fake camera (4:3) is as wide as the 16:9 frame, reaching past it as far above as
  // below. Held upright, the empty animation turns upright (9:16): the camera is as tall as the
  // frame, reaching past it as far left as right.
  await expect.poll(async () => {
    const inside = (await frame.boundingBox())!;
    const whole = (await around.boundingBox())!;
    return [whole.x - inside.x, whole.width - inside.width, whole.height - inside.width * 3 / 4, (inside.y - whole.y) - (whole.y + whole.height - inside.y - inside.height)].map((gap) => Math.round(gap) || 0);
  }).toEqual([0, 0, 0, 0]);
  await page.screenshot({ path: testInfo.outputPath("surround-sideways.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => {
    const inside = (await frame.boundingBox())!;
    const whole = (await around.boundingBox())!;
    return [whole.y - inside.y, whole.height - inside.height, whole.width - inside.height * 4 / 3, (inside.x - whole.x) - (whole.x + whole.width - inside.x - inside.width)].map((gap) => Math.round(gap) || 0);
  }).toEqual([0, 0, 0, 0]);
  await page.screenshot({ path: testInfo.outputPath("surround-upright.png") });

  await take.click();
  await expect(studio.pictures()).toHaveCount(1);
  await studio.picture(1).click();
  await expect(page.locator(".camera-surround")).toHaveCount(0);   // a picture on the graph paper, as before
  await page.getByRole("button", { name: "Back to the camera" }).click();
  await expect(page.locator(".camera-surround")).toHaveCount(1);
});
