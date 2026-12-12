import { describe, expect, it } from "vitest";
import { DEFAULT_GIF_SIZE, GIF_SIZES, gifFileName, gifFrames, gifSize } from "@/core/export/gif";
import { projectExportRect } from "@/core/render";

const holds = (...values: number[]) => values.map((hold) => ({ hold }));
const overlay = (id: string, start: number, length: number) => ({ id, start, length });

describe("gifFrames", () => {
  it("is one GIF frame per picture, as long as it's held", () => {
    expect(gifFrames(holds(1, 4, 2), [], 10)).toEqual([
      { tick: 0, ticks: 1, at: 0, delay: 10 },
      { tick: 1, ticks: 4, at: 1, delay: 40 },
      { tick: 5, ticks: 2, at: 5, delay: 20 },
    ]);
  });

  it("cuts where an overlay starts or ends, and only there", () => {
    // pictures 0-4 and 4-8; a title from 2 to 6
    expect(gifFrames(holds(4, 4), [overlay("title", 2, 4)], 10).map(({ tick, ticks }) => [tick, ticks])).toEqual([[0, 2], [2, 2], [4, 2], [6, 2]]);
  });

  it("doesn't cut where nothing on screen changes; one overlay ending as another starts still does", () => {
    expect(gifFrames(holds(8), [overlay("a", 0, 8)], 10).map(({ ticks }) => ticks)).toEqual([8]);
    expect(gifFrames(holds(8), [overlay("a", 0, 4), overlay("b", 4, 4)], 10).map(({ ticks }) => ticks)).toEqual([4, 4]);
  });

  it("leaves out overlays past the end, and an animation with nothing is no GIF", () => {
    expect(gifFrames(holds(2), [overlay("late", 5, 3)], 10)).toEqual([{ tick: 0, ticks: 2, at: 0, delay: 20 }]);
    expect(gifFrames([], [], 10)).toEqual([]);
  });

  it("leaves skipped pictures out, as Play does", () => {
    expect(gifFrames([{ hold: 1 }, { hold: 4, skipped: true }, { hold: 2 }], [], 10).map(({ tick, delay }) => [tick, delay])).toEqual([[0, 10], [5, 20]]);
  });

  it("rounds the delays so they add up to the real length, not drifting", () => {
    const frames = gifFrames(holds(1, 1, 1, 1, 1, 1, 1, 1), [], 15);   // 6.67 cs each
    expect(frames.map(({ delay }) => delay)).toEqual([7, 6, 7, 7, 6, 7, 7, 6]);
    expect(frames.reduce((sum, { delay }) => sum + delay, 0)).toBe(53);   // 8 / 15 s
  });
});

describe("gifSize", () => {
  it("is a share of the exported part's size, smallest first: 33, 50 (the default), 75 and 100%, in even numbers", () => {
    expect(GIF_SIZES).toEqual(["33", "50", "75", "100"]);
    expect(DEFAULT_GIF_SIZE).toBe("50");
    const rect = projectExportRect({ width: 1280, height: 720 });   // 1208 × 680, the default safe zone
    expect(gifSize(rect, "100")).toEqual({ width: 1208, height: 680 });   // as it is
    expect(gifSize(rect, "75")).toEqual({ width: 906, height: 510 });
    expect(gifSize(rect, "50")).toEqual({ width: 604, height: 340 });
    expect(gifSize(rect, "33")).toEqual({ width: 398, height: 224 });
  });

  it("keeps any shape the safe zone gives", () => {
    expect(gifSize({ width: 400, height: 1000 }, "50")).toEqual({ width: 200, height: 500 });
  });
});

describe("gifFileName", () => {
  it("is the animation's name, without characters a file can't have", () => {
    expect(gifFileName("Dino walk")).toBe("Dino walk.gif");
    expect(gifFileName("Cat: the return / part 2?")).toBe("Cat the return part 2.gif");
    expect(gifFileName("  ...  ")).toBe("animation.gif");
  });
});
