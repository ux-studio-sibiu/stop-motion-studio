import { expect, test } from "./fixtures";

// The stage (step 15): the live camera while it's on; with it off, the selected picture (or the
// last one), drawn by the renderer.

test("with the camera off, the stage shows the selected picture, drawn from the saved photo @smoke", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(2);

  const stage = page.getByRole("img", { name: /^Picture \d+$/ });
  await expect(stage).toHaveAccessibleName("Picture 2");   // nothing selected: the last picture
  // Nothing covers the picture: turning the camera back on is in the camera box beside it (the
  // Camera tab, open until a picture is clicked).
  await expect(page.getByRole("button", { name: "Turn on camera" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Turn camera on" })).toBeVisible();
  await studio.picture(1).click();   // and the Picture tab opens
  await expect(stage).toHaveAccessibleName("Picture 1");

  // The seeded pictures are strongly coloured: once decoded, the stage shows that colour, not the
  // black the canvas starts with. (Several points, in case one hits the white square.)
  await expect.poll(() => stage.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    const points = [0.1, 0.3, 0.5, 0.7, 0.9].map((x) => ctx.getImageData(Math.round(canvas.width * x), Math.round(canvas.height * 0.8), 1, 1).data);
    return points.filter(([r, g, b]) => Math.max(r, g, b) > 80 && Math.max(r, g, b) - Math.min(r, g, b) > 40).length;
  })).toBeGreaterThanOrEqual(3);

  // The safe zone: what the video leaves out, veiled, with a dotted line along each side.
  await expect(page.locator(".safe-zone .edge")).toHaveCount(4);
});

test("on a phone, where there's no camera box, the stage keeps a small bar to turn the camera on", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(1);
  await page.setViewportSize({ width: 390, height: 800 });   // the camera box is hidden on phones (its drawer comes later)
  await expect(page.getByRole("button", { name: "Turn on camera" })).toBeVisible();
});

test("with the camera on, the stage stays live even with a picture selected", async ({ studio, page }) => {
  await studio.open();
  await studio.cameraOn();
  await studio.takePictures(1);
  // Selected with the keys (a click opens the Picture tab, which turns the camera off).
  await studio.track().focus();
  await page.keyboard.press("End");
  await expect(studio.picture(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("video")).toBeVisible();
  await expect(page.locator(".stage-picture")).toHaveCount(0);
  await expect(page.locator(".safe-zone")).toBeVisible();   // over the live camera too, to frame the shot

  // Playing draws the animation over the live camera; pausing shows the camera again.
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".stage-picture")).toBeVisible();
  await expect(page.locator("video")).toHaveCount(1);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator(".stage-picture")).toHaveCount(0);
});

test("see-through, off at first, shows the last picture faintly over the live camera, and remembers its settings", async ({ studio, page }) => {
  await studio.open();
  await studio.cameraOn();
  const ghost = page.locator(".onion-skin");
  await studio.takePictures(1);
  const toggle = page.getByRole("button", { name: "See-through", exact: true });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");   // off in a new animation
  await expect(ghost).toHaveCount(0);
  await toggle.click();
  await expect(ghost).toBeVisible();
  // Drawn and see-through: the middle of the ghost is about 40% opaque.
  await expect.poll(() => ghost.evaluate((canvas: HTMLCanvasElement) => canvas.getContext("2d")!.getImageData(40, canvas.height / 2, 1, 1).data[3])).toBeGreaterThan(90);
  expect(await ghost.evaluate((canvas: HTMLCanvasElement) => canvas.getContext("2d")!.getImageData(40, canvas.height / 2, 1, 1).data[3])).toBeLessThan(115);

  // Its options are in a dropdown on the button.
  await page.getByRole("button", { name: "See-through options" }).click();
  const options = page.getByRole("group", { name: "See-through options" });
  await options.getByRole("button", { name: "2 pictures" }).click();
  await expect(options.getByRole("button", { name: "2 pictures" })).toHaveAttribute("aria-pressed", "true");
  await options.getByRole("checkbox", { name: "Outline only" }).check();
  // The ghost is now black and white: no colour left in the fake camera's green.
  await expect.poll(() => ghost.evaluate((canvas: HTMLCanvasElement) => {
    const [r, g, b] = canvas.getContext("2d")!.getImageData(40, canvas.height * 0.8, 1, 1).data;
    return Math.max(r, g, b) - Math.min(r, g, b);
  })).toBeLessThanOrEqual(3);
  await page.keyboard.press("Escape");
  await expect(options).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(ghost).toHaveCount(0);
  await toggle.click();   // on again: remembered after a reload
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  await page.reload();   // still on after a reload
  await expect(studio.pictures()).toHaveCount(1);
  await expect(page.getByRole("button", { name: "See-through", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("with the camera off, see-through shows the picture before the one on the stage", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(2);
  const ghost = page.locator(".onion-skin");
  await page.getByRole("button", { name: "See-through", exact: true }).click();   // off at first
  await expect(ghost).toBeVisible();          // over picture 2: picture 1, faintly
  await studio.picture(1).click();
  await expect(ghost).toHaveCount(0);         // nothing before picture 1
  await studio.picture(2).click();
  await expect(ghost).toBeVisible();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(ghost).toHaveCount(0);         // hidden while it plays
});

test("spot the difference is a see-through look, instead of outline only; it's remembered", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(2);
  const ghost = page.locator(".onion-skin");
  await page.getByRole("button", { name: "See-through", exact: true }).click();   // off at first
  await page.getByRole("button", { name: "See-through options" }).click();
  const difference = page.getByRole("checkbox", { name: "Spot the difference" });
  const outline = page.getByRole("checkbox", { name: "Outline only" });

  await difference.check();
  await expect(ghost).toHaveClass(/is-difference/);
  expect(await ghost.evaluate((element) => getComputedStyle(element).mixBlendMode)).toBe("difference");
  await expect(page.getByRole("slider", { name: "How strong" })).toBeDisabled();   // always full strength

  await outline.check();   // one look at a time
  await expect(difference).not.toBeChecked();
  await expect(ghost).not.toHaveClass(/is-difference/);
  await difference.check();
  await expect(outline).not.toBeChecked();

  await page.reload();
  await page.getByRole("button", { name: "See-through options" }).click();
  await expect(page.getByRole("checkbox", { name: "Spot the difference" })).toBeChecked();
  await expect(ghost).toHaveClass(/is-difference/);
});

test("the side panel's tabs switch between camera and picture, and the arrow keys move between them", async ({ studio, page }) => {
  await studio.open();
  const cameraTab = page.getByRole("tab", { name: "Camera" });
  const pictureTab = page.getByRole("tab", { name: "Picture" });
  await expect(cameraTab).toHaveAttribute("aria-selected", "true");   // open to start with
  await expect(page.getByRole("button", { name: /^Turn camera (on|off)$/ })).toBeVisible();

  await pictureTab.click();
  await expect(pictureTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Picture" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Turn camera (on|off)$/ })).toBeHidden();

  await page.keyboard.press("ArrowUp");
  await expect(cameraTab).toHaveAttribute("aria-selected", "true");
  await expect(cameraTab).toBeFocused();

  await pictureTab.click();
  await page.reload();   // the open tab is remembered
  await expect(page.getByRole("tab", { name: "Picture" })).toHaveAttribute("aria-selected", "true");
});

test("a new animation always opens on the Camera tab, whichever tab was open last", async ({ studio, projects, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(1);
  const cameraTab = page.getByRole("tab", { name: "Camera" });
  await page.getByRole("tab", { name: "Objects" }).click();

  await studio.open();   // a new one, from the studio's own address
  await expect(cameraTab).toHaveAttribute("aria-selected", "true");

  await page.getByRole("tab", { name: "Objects" }).click();
  await projects.open();
  await projects.newButton().click();   // and from New animation on the home page
  await expect(page).toHaveURL(/\/studio\?project=/);
  await expect(cameraTab).toHaveAttribute("aria-selected", "true");
});

test("the safe zone's lines move one at a time, dragged with Shift held: any video size; saved with the animation and undoable", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  await studio.seedPictures(1);
  const line = (side: string) => page.locator(`.safe-zone .edge.is-${side}`);
  await expect(line("top")).toHaveAttribute("y1", "20");   // the default: 20 px top and bottom,
  await expect(line("left")).toHaveAttribute("x1", "36");  // the sides as large a share (1208 × 680)
  await expect(line("top")).toHaveAttribute("x2", "1280");  // each line right across the picture
  await expect(line("left")).toHaveAttribute("y2", "720");
  const handle = (side: string) => page.getByRole("separator", { name: `${side} line of the safe zone` });
  await expect(handle("Top")).toHaveCount(0);   // no handles without Shift

  // With Shift held, each line has a move arrow; dragging the top one moves it, the size shows meanwhile.
  const stage = (await page.locator(".stage-view").boundingBox())!;
  const at = (x: number, y: number) => ({ x: stage.x + (x / 1280) * stage.width, y: stage.y + (y / 720) * stage.height });
  await page.keyboard.down("Shift");
  for (const side of ["Top", "Right", "Bottom", "Left"]) await expect(handle(side)).toBeVisible();
  const grab = (await handle("Top").locator(".arrow").boundingBox())!;
  await page.mouse.move(grab.x + grab.width / 2, grab.y + grab.height / 2);
  await page.mouse.down();
  await page.mouse.move(grab.x + grab.width / 2, at(0, 100).y, { steps: 4 });
  await expect(line("top")).toHaveAttribute("y1", "100");   // the stage follows while dragging
  await expect(page.locator(".safe-zone-size")).toHaveText("1208 × 600");
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveAttribute("title", "Undo: Change safe zone");

  // The left one dragged past the picture's edge: that side cuts nothing.
  const left = (await handle("Left").boundingBox())!;
  await page.mouse.move(left.x + left.width / 2, left.y + left.height / 3);
  await page.mouse.down();
  await page.mouse.move(stage.x - 40, left.y + left.height / 3, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(handle("Top")).toHaveCount(0);   // Shift let go: the handles go
  await expect(line("left")).toHaveCount(0);    // a side that cuts nothing has no line
  await expect(line("top")).toHaveAttribute("y1", "100");
  await page.getByRole("button", { name: "Playback options" }).click();
  await expect(page.getByText("Video size: 1244 × 600")).toBeVisible();   // what's inside the lines, any shape
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Undo" }).click();   // undo: the left line back
  await expect(line("left")).toHaveAttribute("x1", "36");
  await expect(line("top")).toHaveAttribute("y1", "100");

  await page.reload();   // saved with the animation, as it was left
  await expect(line("top")).toHaveAttribute("y1", "100");
  await expect(line("left")).toHaveAttribute("x1", "36");
});

// The Help window (instead of roadmap step 30): how to make an animation, and every shortcut.
test("Help shows how to use the studio and its keys; ? opens it, Escape closes it", async ({ studio, page }) => {
  await studio.withoutCamera();
  await studio.open();
  const help = page.getByRole("dialog", { name: "How to use the studio" });
  // The Help button sits under the Save button, under the back arrow.
  const saveBox = (await page.getByRole("button", { name: "Save", exact: true }).boundingBox())!;
  const helpBox = (await page.getByRole("button", { name: "Help" }).boundingBox())!;
  expect(helpBox.y).toBeGreaterThan(saveBox.y + saveBox.height);
  expect(Math.abs(helpBox.x - saveBox.x)).toBeLessThan(2);
  await page.getByRole("button", { name: "Help" }).click();
  await expect(help).toBeVisible();
  await expect(help.getByRole("heading", { name: "Making an animation" })).toBeVisible();
  for (const section of ["Anywhere in the studio", "Camera tab", "Timeline", "Picture tab, on the stage", "Objects tab, on the stage"]) await expect(help.getByRole("region", { name: section, exact: true })).toBeVisible();
  await expect(help.getByText("Undo", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toBeHidden();

  await page.keyboard.press("?");
  await expect(help).toBeVisible();
  await help.getByRole("button", { name: "Close" }).click();
  await expect(help).toBeHidden();
});
