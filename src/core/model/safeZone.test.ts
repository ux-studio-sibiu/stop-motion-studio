import { describe, expect, it } from "vitest";
import { centredZone, clampSafeMargin, clampSafeZone, safeMargin, MIN_INSIDE, NO_SAFE_ZONE, sameSafeZone, safeZoneOf, snapSafeZone } from "@/core/model";

describe("the old band (before the four sides)", () => {
  it("defaults to 20 px for projects that never set it, and stays within 0-60 whole pixels", () => {
    expect(safeMargin({})).toBe(20);
    expect(safeMargin({ safeMargin: 0 })).toBe(0);
    expect(safeMargin({ safeMargin: 33.6 })).toBe(34);
    expect(clampSafeMargin(-5)).toBe(0);
    expect(clampSafeMargin(500)).toBe(60);
    expect(clampSafeMargin(Number.NaN)).toBe(20);
  });
});

describe("safe zone sides", () => {
  it("an animation made before the four sides keeps its old band all round, as a share of each side", () => {
    expect(safeZoneOf({ width: 1280, height: 720 })).toEqual({ top: 20 / 720, right: 36 / 1280, bottom: 20 / 720, left: 36 / 1280 });   // 20 px: 1208 x 680
    expect(safeZoneOf({ width: 1280, height: 720, safeMargin: 0 })).toEqual(NO_SAFE_ZONE);
    expect(centredZone({ width: 1280, height: 720 }, 60)).toEqual(safeZoneOf({ width: 1280, height: 720, safeMargin: 60 }));
  });

  it("its own four sides win, kept in range", () => {
    expect(safeZoneOf({ width: 1280, height: 720, safeMargin: 30, safeZone: { top: 0.1, right: 0, bottom: 0.2, left: 0.3 } })).toEqual({ top: 0.1, right: 0, bottom: 0.2, left: 0.3 });
  });

  it("no side below 0, and opposite sides never closer than a tenth of the picture", () => {
    expect(MIN_INSIDE).toBe(0.1);
    expect(clampSafeZone({ top: -0.2, right: 0.7, bottom: 0.5, left: 0.4 })).toEqual({ top: 0, right: 0.5, bottom: 0.5, left: 0.4 });
    expect(clampSafeZone({ top: 2, right: 0, bottom: 0, left: 0 }).top).toBe(0.9);
    expect(clampSafeZone({ top: "far", right: Number.NaN, bottom: null, left: undefined })).toEqual(NO_SAFE_ZONE);   // anything from an old or hand-edited backup
  });

  it("snaps each side to a whole pixel of the picture", () => {
    expect(snapSafeZone({ width: 1280, height: 720 }, { top: 0.10003, right: 0.0004, bottom: 0, left: 0.5 })).toEqual({ top: 72 / 720, right: 1 / 1280, bottom: 0, left: 0.5 });
  });

  it("compares by its sides", () => {
    expect(sameSafeZone({ top: 0.1, right: 0, bottom: 0, left: 0 }, { top: 0.1, right: 0, bottom: 0, left: 0 })).toBe(true);
    expect(sameSafeZone({ top: 0.1, right: 0, bottom: 0, left: 0 }, NO_SAFE_ZONE)).toBe(false);
  });
});
