import { describe, expect, it } from "vitest";
import { centredZone, NO_SAFE_ZONE, SAFE_MARGIN } from "@/core/model";
import { projectExportRect, zoneRect } from "@/core/render";

// An animation made before the four sides, with its old band (none set: the default, 20 px).
const exportRect = (size: { width: number; height: number }, margin?: number) => projectExportRect({ ...size, ...(margin === undefined ? {} : { safeMargin: margin }) });

const shape = ({ width, height }: { width: number; height: number }) => width / height;

describe("the old band, as older animations export", () => {
  it("takes the margin off the short sides and as large a share off the long ones: the picture's own shape, centred", () => {
    expect(SAFE_MARGIN).toBe(20);
    const rect = exportRect({ width: 1280, height: 720 });
    expect(rect).toEqual({ x: 36, y: 20, width: 1208, height: 680 });
    expect(Math.abs(shape(rect) - 16 / 9)).toBeLessThan(2 / 680);   // 16:9, to within the even-pixel rounding
  });

  it("keeps the shape of a tall picture too, the margin then on its left and right", () => {
    const rect = exportRect({ width: 720, height: 1280 }, 20);
    expect(rect).toEqual({ x: 20, y: 36, width: 680, height: 1208 });
  });

  it("keeps the size even, inside the line", () => {
    const rect = exportRect({ width: 1281, height: 721 });
    expect(rect.width % 2).toBe(0);
    expect(rect.height % 2).toBe(0);
    expect(rect.x).toBeGreaterThanOrEqual(20);
    expect(rect.x + rect.width).toBeLessThanOrEqual(1281 - 20);
    expect(rect.y + rect.height).toBeLessThanOrEqual(721 - 20);
  });

  it("never eats the whole picture on a tiny project, and allows no margin at all", () => {
    expect(exportRect({ width: 30, height: 20 })).toEqual({ x: 14, y: 9, width: 2, height: 2 });
    expect(exportRect({ width: 1280, height: 720 }, 0)).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
  });

  it("for an animation made before the four sides, its old band, or the default when it has none: as it exported then", () => {
    expect(projectExportRect({ width: 1280, height: 720, safeMargin: 0 })).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
    expect(projectExportRect({ width: 1280, height: 720 })).toEqual({ x: 36, y: 20, width: 1208, height: 680 });
    expect(projectExportRect({ width: 1280, height: 720, safeMargin: 40 })).toEqual(zoneRect({ width: 1280, height: 720 }, centredZone({ width: 1280, height: 720 }, 40)));
  });

  it("for an animation with four sides of its own, what's inside them, whatever its shape", () => {
    const safeZone = { top: 0.25, right: 0.5, bottom: 0, left: 0.1 };
    expect(projectExportRect({ width: 1280, height: 720, safeZone, safeMargin: 30 })).toEqual({ x: 128, y: 180, width: 512, height: 540 });   // its own sides win over an old band
  });
});

describe("zoneRect", () => {
  it("is what's inside the four lines, each on a whole pixel", () => {
    expect(zoneRect({ width: 1280, height: 720 }, { top: 0.1, right: 0.05, bottom: 0.2, left: 0.25 })).toEqual({ x: 320, y: 72, width: 896, height: 504 });
    expect(zoneRect({ width: 1280, height: 720 }, NO_SAFE_ZONE)).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
  });

  it("keeps the size even, losing the odd pixel on the right or at the bottom", () => {
    const rect = zoneRect({ width: 1280, height: 720 }, { top: 1 / 720, right: 0, bottom: 0, left: 1 / 1280 });   // 1279 x 719 inside
    expect(rect).toEqual({ x: 1, y: 1, width: 1278, height: 718 });
  });

  it("never less than a tenth of the picture, however far the lines are dragged in", () => {
    const rect = zoneRect({ width: 1280, height: 720 }, { top: 0.8, right: 0.8, bottom: 0.8, left: 0.8 });
    expect(rect).toEqual({ x: 1024, y: 576, width: 128, height: 72 });
  });
});
