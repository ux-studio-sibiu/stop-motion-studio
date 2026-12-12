import { expect, test } from "./fixtures";

// Undo and redo (step 11). Taking and deleting pictures are commands, so both can be undone.

test.beforeEach(async ({ studio }) => {
  await studio.open();
});

test("undo takes back the last picture, redo brings it back @smoke", async ({ studio }) => {
  await studio.cameraOn();
  await expect(studio.undoButton()).toBeDisabled();
  await studio.takePictures(2);
  const taken = await studio.order();

  await studio.undoButton().click();
  await expect(studio.pictures()).toHaveCount(1);
  await expect(studio.redoButton()).toBeEnabled();

  await studio.redoButton().click();
  await expect.poll(() => studio.order()).toEqual(taken);
  await expect(studio.redoButton()).toBeDisabled();
  await expect(studio.undoButton()).toHaveAttribute("title", "Undo: Take picture");
});

test("delete three pictures with the Delete key, undo three times: all back in place", async ({ studio, page }) => {
  await studio.seedPictures(5);
  const taken = await studio.order();

  await studio.picture(2).click();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Delete");   // the next picture is selected each time
  await expect.poll(() => studio.order()).toEqual([taken[0], taken[4]]);
  await expect(studio.undoButton()).toHaveAttribute("title", "Undo: Delete picture");

  for (let i = 0; i < 3; i++) await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => studio.order()).toEqual(taken);
  await expect(studio.picture(2)).toHaveAttribute("aria-selected", "true");   // the last one restored
  await expect.poll(() => studio.thumbnailOf(3)).toMatchObject({ type: "image/jpeg" });   // photos were kept

  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(studio.pictures()).toHaveCount(4);
});

test("the delete button removes the selected picture, and is off with nothing selected", async ({ studio }) => {
  await studio.seedPictures(2);
  const taken = await studio.order();
  await expect(studio.deleteButton()).toBeDisabled();

  await studio.picture(1).click();
  await studio.deleteButton().click();
  await expect.poll(() => studio.order()).toEqual([taken[1]]);
  await expect(studio.picture(1)).toHaveAttribute("aria-selected", "true");
});

test("a new change clears redo", async ({ studio, page }) => {
  await studio.seedPictures(2);
  await studio.picture(1).click();
  await page.keyboard.press("Delete");
  await studio.undoButton().click();
  await expect(studio.redoButton()).toBeEnabled();
  await expect(studio.pictures()).toHaveCount(2);
  await studio.picture(1).click();
  await studio.duplicateButton().click();   // a new change
  await expect(studio.pictures()).toHaveCount(3);
  await expect(studio.redoButton()).toBeDisabled();
});

test("history is per visit: after a reload the pictures stay and there's nothing to undo", async ({ studio, page }) => {
  await studio.seedPictures(2);
  await studio.picture(1).click();
  await page.keyboard.press("Delete");   // a change that could be undone
  await expect(studio.undoButton()).toBeEnabled();
  await expect(studio.pictures()).toHaveCount(1);
  await page.reload();
  await expect(studio.pictures()).toHaveCount(1);
  await expect(studio.undoButton()).toBeDisabled();
});
