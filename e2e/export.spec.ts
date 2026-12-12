import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { readGif } from "../src/adapters/export/gifReader";
import { expect, test } from "./fixtures";

// Save as GIF (step 25), in the Save menu under the back arrow: downloads a GIF of the animation, at the size picked
// in its options, with its quality (both remembered). The file is read back here: its size, its pictures and their delays.

test.beforeEach(async ({ studio }) => {
  await studio.withoutCamera();
  await studio.open();
});

// The ways to save are in the Save menu, under the back arrow: open it (if it isn't).
async function openSave(page: Page) {
  const save = page.getByRole("button", { name: "Save", exact: true });
  if ((await save.getAttribute("aria-expanded")) !== "true") await save.click();
}

async function saveGif(page: Page) {
  await openSave(page);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as GIF" }).click();
  const download = await downloading;
  const bytes = new Uint8Array(await readFile((await download.path())!));
  const { header, width, height, delays } = readGif(bytes);
  return { name: download.suggestedFilename(), gif: { header, width, height, delays }, bytes: bytes.length };
}

test("Save as GIF downloads the animation: inside the safe zone, every picture as long as it's held @smoke", async ({ studio, page }) => {
  await openSave(page);
  await expect(page.getByRole("button", { name: "Save as GIF" })).toBeDisabled();   // nothing to save yet
  await studio.seedPictures(3);   // one tick each at 8 per second
  const { name, gif } = await saveGif(page);
  expect(name).toMatch(/\.gif$/);
  // 1280 × 720 inside the default safe zone is 1208 × 680, at 50% (the default)
  expect(gif).toEqual({ header: "GIF89a", width: 604, height: 340, delays: [13, 12, 13] });   // 3 / 8 s in all
  await expect(page.getByRole("status").filter({ hasText: /^Saved / })).toBeVisible();
});

test("a skipped picture is left out of the GIF, as Play leaves it out", async ({ studio, page }) => {
  await studio.seedPictures(3);   // one tick each at 8 per second
  await studio.picture(2).click();
  await page.getByRole("checkbox", { name: "Skip picture 2 when playing" }).click();
  await expect(studio.picture(2)).toHaveClass(/is-skipped/);
  const { gif } = await saveGif(page);
  expect(gif.delays).toEqual([13, 12]);   // two pictures, 2 / 8 s
});

test("the GIF size is picked in its options and remembered", async ({ studio, page }) => {
  await studio.seedPictures(2);
  await openSave(page);
  await page.getByRole("button", { name: "GIF settings" }).click();
  const size = page.getByRole("slider", { name: "Size" });
  await expect(size).toHaveAttribute("aria-valuetext", "50%, 604 × 340");   // the default: half the video's size
  await size.fill("0");
  await expect(size).toHaveAttribute("aria-valuetext", "33%, 398 × 224");   // the options stay open

  await page.reload();
  expect(await saveGif(page).then(({ gif }) => [gif.width, gif.height])).toEqual([398, 224]);

  await openSave(page);
  await page.getByRole("button", { name: "GIF settings" }).click();
  await size.fill("3");
  await expect(size).toHaveAttribute("aria-valuetext", "100%, 1208 × 680");   // as it is, inside the safe zone
  await page.keyboard.press("Escape");
  expect(await saveGif(page).then(({ gif }) => [gif.width, gif.height])).toEqual([1208, 680]);
});

test("the quality slider makes the file smaller when the pictures barely change, and is remembered", async ({ studio, page }) => {
  await studio.seedPictures(1);
  await studio.picture(1).click();
  await page.keyboard.press("ControlOrMeta+d");   // three copies of one picture: nothing changes between them
  await page.keyboard.press("ControlOrMeta+d");
  await expect(studio.pictures()).toHaveCount(3);

  await openSave(page);
  await page.getByRole("button", { name: "GIF settings" }).click();
  const quality = page.getByRole("slider", { name: "Quality" });
  await expect(quality).toHaveAttribute("aria-valuetext", "medium");   // the default
  await quality.fill("2");
  await expect(quality).toHaveAttribute("aria-valuetext", "high, biggest file");
  await page.keyboard.press("Escape");
  const high = await saveGif(page);

  await page.reload();
  await openSave(page);
  await page.getByRole("button", { name: "GIF settings" }).click();
  await expect(page.getByRole("slider", { name: "Quality" })).toHaveAttribute("aria-valuetext", "high, biggest file");   // remembered
  await page.getByRole("slider", { name: "Quality" }).fill("1");
  await page.keyboard.press("Escape");
  const medium = await saveGif(page);

  expect(medium.gif.delays).toEqual(high.gif.delays);   // the same pictures, as long
  expect(medium.bytes).toBeLessThan(high.bytes * 0.8);   // the copies stored as "nothing changed"
});

// Save as MP4 (step 26): the file is read back with Mediabunny's own reader. The button says what it
// saves: MP4, or WebM in a browser that can't make MP4s (the test browser may be either).

const VIDEO = /^Save as (MP4|WebM)$/;
test("Save as MP4 downloads the animation: its full exported size, as long as it plays, a frame per change", async ({ studio, page }) => {
  const { ALL_FORMATS, BufferSource, Input } = await import("mediabunny");
  await openSave(page);
  await expect(page.getByRole("button", { name: VIDEO })).toBeDisabled();   // nothing to save yet
  await studio.seedPictures(3);   // one tick each at 8 per second: 0.375 s
  await studio.picture(2).click();
  for (let i = 0; i < 3; i++) await page.keyboard.press("]");   // picture 2 held for 4 ticks: one frame, half a second

  const downloading = page.waitForEvent("download");
  await openSave(page);
  await page.getByRole("button", { name: VIDEO }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.(mp4|webm)$/);
  await expect(page.getByRole("status").filter({ hasText: /^Saved .*\.(mp4|webm)$/ })).toBeVisible();

  const bytes = await readFile((await download.path())!);
  using input = new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) });
  const track = (await input.getPrimaryVideoTrack())!;
  expect([track.displayWidth, track.displayHeight]).toEqual([1208, 680]);   // inside the safe zone, 16:9
  expect(await input.computeDuration()).toBeCloseTo(0.75, 2);              // 1 + 4 + 1 ticks at 8 per second
  expect((await track.computePacketStats()).packetCount).toBe(3);
});

// Sounds in the video (step 29b): the sound row is mixed into an audio track (AAC in an MP4, Opus
// in a WebM), and the video is as long as before.
test("a safe zone of any shape gives a video and a GIF of exactly that size", async ({ studio, page }) => {
  const { ALL_FORMATS, BufferSource, Input } = await import("mediabunny");
  await studio.seedPictures(2);
  await studio.moveSafeZoneLine("Right", 900);   // 36 to 900: 864 wide
  await studio.moveSafeZoneLine("Top", 0);       // past nothing: the top cuts nothing, 0 to 700: 700 tall
  await page.getByRole("button", { name: "Playback options" }).click();
  await expect(page.getByText("Video size: 864 × 700")).toBeVisible();
  await page.keyboard.press("Escape");

  const downloading = page.waitForEvent("download");
  await openSave(page);
  await page.getByRole("button", { name: VIDEO }).click();
  using input = new Input({ formats: ALL_FORMATS, source: new BufferSource(await readFile((await (await downloading).path())!)) });
  const track = (await input.getPrimaryVideoTrack())!;
  expect([track.displayWidth, track.displayHeight]).toEqual([864, 700]);
  expect(await saveGif(page).then(({ gif }) => [gif.width, gif.height])).toEqual([432, 350]);   // 50%
});

// A JPEG's width and height, from its frame header (SOF0-SOF2).
function jpegSize(bytes: Uint8Array): [number, number] {
  for (let at = 2; at < bytes.length; ) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xc2) return [(bytes[at + 7] << 8) | bytes[at + 8], (bytes[at + 5] << 8) | bytes[at + 6]];
    at += 2 + ((bytes[at + 2] << 8) | bytes[at + 3]);
  }
  throw new Error("Not a JPEG");
}

test("Export frame N as JPG saves the selected picture, inside the safe zone at full size", async ({ studio, page }) => {
  await studio.seedPictures(3);
  await studio.picture(2).click();
  await openSave(page);
  const button = page.getByRole("button", { name: "Export frame 2 as JPG" });
  await expect(button).toBeEnabled();
  const downloading = page.waitForEvent("download");
  await button.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/, frame 2\.jpg$/);
  const bytes = new Uint8Array(await readFile((await download.path())!));
  expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);   // a JPEG
  expect(jpegSize(bytes)).toEqual([1208, 680]);   // what's inside the default safe zone, full size
});

test("Save as MP4 carries the sounds as an audio track", async ({ studio, page }) => {
  const { ALL_FORMATS, BufferSource, Input } = await import("mediabunny");
  await studio.seedPictures(4);   // 0.5 s
  await studio.dragSound("Pop");
  await expect(page.getByRole("group", { name: "Sound Layer" }).getByRole("button")).toHaveCount(1);

  const downloading = page.waitForEvent("download");
  await openSave(page);
  await page.getByRole("button", { name: VIDEO }).click();
  const bytes = await readFile((await (await downloading).path())!);
  using input = new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) });
  const audio = await input.getPrimaryAudioTrack();
  expect(audio).not.toBeNull();
  expect(["aac", "opus"]).toContain(audio!.codec);
  expect(await input.computeDuration()).toBeCloseTo(0.5, 1);
});

test("the Save button sits under the back arrow and lists Save as MP4, then Save as GIF with its options, then Export frame as JPG", async ({ studio, page }) => {
  await studio.seedPictures(1);
  const back = (await page.getByRole("link", { name: "All projects" }).boundingBox())!;
  const save = page.getByRole("button", { name: "Save", exact: true });
  const box = (await save.boundingBox())!;
  expect(box.y).toBeGreaterThan(back.y + back.height);   // under it...
  expect(Math.abs(box.x - back.x)).toBeLessThan(2);       // ...lined up with it
  await expect(page.getByRole("button", { name: VIDEO })).toBeHidden();
  await save.click();
  const list = page.getByRole("group", { name: "Save as" });
  await expect(list.getByRole("button", { name: VIDEO })).toBeVisible();   // shown once the browser has said which video it can make
  const names = await list.locator(":scope > .export-menu > .toggle").evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")));
  expect(names).toHaveLength(3);
  expect(names[0]).toMatch(VIDEO);
  expect(names[1]).toBe("Save as GIF");
  expect(names[2]).toMatch(/^Export frame (1 )?as JPG$/);
  await expect(list.getByRole("button", { name: "GIF settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
});
