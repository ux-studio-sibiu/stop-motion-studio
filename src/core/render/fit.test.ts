import { describe, expect, it } from "vitest";
import { cameraAround, clampFraming, coverCrop, framedCrop, framingTransform, NO_FRAMING, nudgeFraming } from "@/core/render/fit";

describe("coverCrop", () => {
  it("keeps the whole source when the shapes match", () => {
    expect(coverCrop(1920, 1080, 1280, 720)).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
  });

  it("cuts top and bottom from a 4:3 camera into a 16:9 frame", () => {
    expect(coverCrop(640, 480, 1280, 720)).toEqual({ x: 0, y: 60, width: 640, height: 360 });
  });

  it("cuts the sides from a portrait camera", () => {
    const crop = coverCrop(720, 1280, 1280, 720);
    expect(crop.width).toBe(720);
    expect(crop.height).toBeCloseTo(405);
    expect(crop.y).toBeCloseTo((1280 - 405) / 2);
  });

  it("cuts the sides from an ultra-wide camera", () => {
    expect(coverCrop(2560, 1080, 1280, 720)).toEqual({ x: 320, y: 0, width: 1920, height: 1080 });
  });

  it("returns an empty rect for empty sizes (a video before its first frame)", () => {
    expect(coverCrop(0, 0, 1280, 720)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });
});

describe("camera framing", () => {
  const crop = { x: 0, y: 60, width: 640, height: 360 };   // a 4:3 camera's cover crop into 16:9

  it("keeps the whole crop at no zoom, wherever it's moved", () => {
    expect(framedCrop(crop, NO_FRAMING)).toEqual(crop);
    expect(framedCrop(crop, { zoom: 1, x: 1, y: -1 })).toEqual(crop);
  });

  it("zooms into the middle: half the crop at 2x", () => {
    expect(framedCrop(crop, { zoom: 2, x: 0, y: 0 })).toEqual({ x: 160, y: 150, width: 320, height: 180 });
  });

  it("moves as far as the zoom allows, never out of the picture", () => {
    expect(framedCrop(crop, { zoom: 2, x: -1, y: -1 })).toEqual({ x: 0, y: 60, width: 320, height: 180 });
    expect(framedCrop(crop, { zoom: 2, x: 1, y: 1 })).toEqual({ x: 320, y: 240, width: 320, height: 180 });
    expect(framedCrop(crop, { zoom: 2, x: 5, y: -5 })).toEqual({ x: 320, y: 60, width: 320, height: 180 });
  });

  it("keeps values in range: zoom 1 to 3, no movement at no zoom", () => {
    expect(clampFraming({ zoom: 9, x: 0.5, y: 0 })).toEqual({ zoom: 3, x: 0.5, y: 0 });
    expect(clampFraming({ zoom: 0.5, x: 0.5, y: 0.5 })).toEqual(NO_FRAMING);
    expect(clampFraming({ zoom: Number.NaN, x: 0, y: 0 })).toEqual(NO_FRAMING);
  });

  it("nudges a tenth of the way, up to the edge", () => {
    expect(nudgeFraming({ zoom: 2, x: 0, y: 0 }, 1, -1)).toEqual({ zoom: 2, x: 0.1, y: -0.1 });
    expect(nudgeFraming({ zoom: 2, x: 0.95, y: 0 }, 1, 0)).toEqual({ zoom: 2, x: 1, y: 0 });
    expect(nudgeFraming(NO_FRAMING, 1, 0)).toEqual(NO_FRAMING);   // nothing to move at no zoom
  });

  it("shows on the stage what a capture keeps: the scaled, moved picture's middle is the crop's middle", () => {
    const framing = { zoom: 2, x: 0.5, y: -1 };
    const { scale, moveX, moveY } = framingTransform(framing);
    // A point of the picture at fraction f across ends up at 0.5 + (f - 0.5 + move) * scale on the
    // stage; the stage's middle (0.5) shows the picture's fraction 0.5 - move.
    const kept = framedCrop({ x: 0, y: 0, width: 1, height: 1 }, framing);
    expect(scale).toBe(2);
    expect(0.5 - moveX / 100).toBeCloseTo(kept.x + kept.width / 2);
    expect(0.5 - moveY / 100).toBeCloseTo(kept.y + kept.height / 2);
    expect(framingTransform(NO_FRAMING)).toEqual({ scale: 1, moveX: 0, moveY: 0 });
  });
});

describe("cameraAround", () => {
  it("puts a 4:3 camera round a 16:9 frame: as wide, the cut top and bottom above and below it", () => {
    // 640 x 480 into 320 x 180: the crop is 640 x 360 from y 60, at half size.
    expect(cameraAround(640, 480, 320, 180, NO_FRAMING)).toEqual({ x: 0, y: -30, width: 320, height: 240 });
  });

  it("puts an upright phone camera round the frame: its sides cut off left and right", () => {
    // 720 x 1280 into 320 x 180: the crop is 720 x 405 from y 437.5, at 4/9.
    const around = cameraAround(720, 1280, 320, 180, NO_FRAMING);
    expect(around.width).toBeCloseTo(320);
    expect(around.height).toBeCloseTo(568.89, 2);
    expect(around.y).toBeCloseTo(-194.44, 2);
    expect(around.x).toBeCloseTo(0);
  });

  it("a zoom makes the whole picture bigger round the frame, and moving the framing moves it the other way", () => {
    // 1280 x 720 into 320 x 180, zoomed 2x to the right: the crop is 640 x 360 from x 640, y 180.
    expect(cameraAround(1280, 720, 320, 180, { zoom: 2, x: 1, y: 0 })).toEqual({ x: -320, y: -90, width: 640, height: 360 });
  });

  it("the part of the picture inside the frame is exactly what a capture keeps", () => {
    const framing = { zoom: 1.5, x: -0.4, y: 0.6 };
    const crop = framedCrop(coverCrop(1920, 1080, 1280, 720), framing);
    const around = cameraAround(1920, 1080, 640, 360, framing);
    const scale = around.width / 1920;
    expect(-around.x / scale).toBeCloseTo(crop.x);
    expect(-around.y / scale).toBeCloseTo(crop.y);
    expect(640 / scale).toBeCloseTo(crop.width);
  });

  it("without a picture yet, nothing", () => {
    expect(cameraAround(0, 0, 320, 180, NO_FRAMING)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });
});
