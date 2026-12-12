import { describe, expect, it } from "vitest";
import { formatSeconds, formatTicks, frameIndexAt, frameStarts, playLength, playSpans, playTickAt, spansFrom, timelineTick, pxPerTick, resizeHolds, rulerScale, secondsToTicks, ticksFromPx, ticksToSeconds, totalTicks, trueShapeZoom } from "@/core/model";

describe("ticksFromPx", () => {
  it("snaps a drag to the nearest whole tick", () => {
    expect(ticksFromPx(29, 20)).toBe(1);
    expect(ticksFromPx(31, 20)).toBe(2);
    expect(ticksFromPx(-41, 20)).toBe(-2);
    expect(ticksFromPx(9, 20)).toBe(0);
    expect(Object.is(ticksFromPx(-9, 20), 0)).toBe(true);   // not -0
  });

  it("is 0 for nonsense", () => {
    expect(ticksFromPx(Number.NaN, 20)).toBe(0);
    expect(ticksFromPx(40, 0)).toBe(0);
  });
});

describe("resizeHolds", () => {
  const frames = [{ id: "a", hold: 1 }, { id: "b", hold: 3 }];

  it("changes every picture by the same amount", () => {
    expect(resizeHolds(frames, 2)).toEqual([{ id: "a", from: 1, to: 3 }, { id: "b", from: 3, to: 5 }]);
  });

  it("keeps every picture at least 1 tick, and leaves out those that don't change", () => {
    expect(resizeHolds(frames, -1)).toEqual([{ id: "b", from: 3, to: 2 }]);
    expect(resizeHolds(frames, -5)).toEqual([{ id: "b", from: 3, to: 1 }]);
    expect(resizeHolds(frames, 0)).toEqual([]);
  });
});

const holds = (...values: number[]) => values.map((hold) => ({ hold }));

describe("ticks, seconds and pixels", () => {
  it("converts both ways at the project's speed", () => {
    expect(ticksToSeconds(16, 8)).toBe(2);
    expect(secondsToTicks(1.5, 8)).toBe(12);
    expect(secondsToTicks(0.3, 8)).toBe(2);   // rounded to a whole tick
  });

  it("makes a tick 1/fps of a second wide", () => {
    expect(pxPerTick(160, 8)).toBe(20);
    expect(pxPerTick(160, 16)).toBe(10);
  });
});

describe("frame starts", () => {
  it("lays frames end to end", () => {
    expect(frameStarts(holds(1, 3, 2))).toEqual([0, 1, 4]);
    expect(totalTicks(holds(1, 3, 2))).toBe(6);
  });

  it("handles an empty animation", () => {
    expect(frameStarts([])).toEqual([]);
    expect(totalTicks([])).toBe(0);
  });
});

describe("frameIndexAt", () => {
  const frames = holds(1, 3, 2);   // ticks 0 | 1 2 3 | 4 5

  it.each([[0, 0], [1, 1], [3, 1], [4, 2], [5, 2]])("at tick %d shows frame %d", (tick, index) => {
    expect(frameIndexAt(frames, tick)).toBe(index);
  });

  it("shows the last frame past the end, and nothing for an empty animation", () => {
    expect(frameIndexAt(frames, 99)).toBe(2);
    expect(frameIndexAt([], 0)).toBe(-1);
  });
});

describe("rulerScale", () => {
  it("labels every second when seconds are wide, further apart when they're narrow", () => {
    expect(rulerScale(160).labelSeconds).toBe(1);
    expect(rulerScale(40).labelSeconds).toBe(2);
    expect(rulerScale(10).labelSeconds).toBe(10);
  });

  it("never puts labels closer than the gap", () => {
    for (const pxPerSecond of [5, 13, 40, 77, 160, 640]) {
      const { labelSeconds } = rulerScale(pxPerSecond);
      expect(labelSeconds * pxPerSecond).toBeGreaterThanOrEqual(64);
    }
  });

  it("adds finer marks when zoomed in", () => {
    expect(rulerScale(160).markSeconds).toBe(1);
    expect(rulerScale(240).markSeconds).toBe(0.5);
    expect(rulerScale(640).markSeconds).toBe(0.25);
  });
});

describe("formatTicks", () => {
  it("reads as seconds, exact to a hundredth, without trailing zeros", () => {
    expect(formatTicks(12, 8)).toBe("1.5 s");
    expect(formatTicks(1, 8)).toBe("0.13 s");
    expect(formatTicks(16, 8)).toBe("2 s");
    expect(formatTicks(0, 8)).toBe("0 s");
  });
});

describe("formatSeconds", () => {
  it.each([[0, "0s"], [4, "4s"], [59.4, "59s"], [60, "1:00"], [725, "12:05"]])("shows %d seconds as %s", (seconds, text) => {
    expect(formatSeconds(seconds)).toBe(text);
  });
});

describe("trueShapeZoom", () => {
  it("draws a one-tick picture at the animation's own shape", () => {
    // 90 px tall at 16:9 is 160 px wide: at 12 per second, 1920 px a second.
    const zoom = trueShapeZoom(90, { width: 1280, height: 720 }, 12);
    expect(zoom).toBe(1920);
    expect(pxPerTick(zoom, 12)).toBe(160);
    expect(pxPerTick(trueShapeZoom(90, { width: 720, height: 720 }, 8), 8)).toBe(90);   // square
  });
});

describe("playing without the skipped pictures", () => {
  // Four pictures of 2, 1, 3 and 2 ticks (starting at 0, 2, 3, 6); the second and third skipped.
  const frames = [{ hold: 2 }, { hold: 1, skipped: true }, { hold: 3, skipped: true }, { hold: 2 }];
  const spans = playSpans(frames);

  it("plays the pictures that aren't skipped, one after another", () => {
    expect(spans).toEqual([{ start: 0, end: 2 }, { start: 6, end: 8 }]);   // the two skipped ones, side by side: one gap
    expect(playLength(spans)).toBe(4);
    expect([0, 1, 2, 3].map((tick) => timelineTick(spans, tick))).toEqual([0, 1, 6, 7]);   // straight from the first to the last
    expect(timelineTick(spans, 99)).toBe(7);   // past the end: the last tick that plays
  });

  it("starts from a skipped picture at the next one that plays", () => {
    expect(playTickAt(spans, 0)).toBe(0);
    expect(playTickAt(spans, 3)).toBe(2);   // in a skipped picture: where the last picture starts playing
    expect(playTickAt(spans, 7)).toBe(3);
    expect(playTickAt(spans, 8)).toBe(4);   // past the end: the play length
  });

  it("without skipped pictures, plays the whole timeline; with all skipped, nothing", () => {
    expect(playSpans([{ hold: 2 }, { hold: 3 }])).toEqual([{ start: 0, end: 5 }]);
    const none = playSpans([{ hold: 2, skipped: true }]);
    expect(playLength(none)).toBe(0);
    expect(timelineTick(none, 0)).toBe(0);
  });

  it("gives what's left to play from a point in playing, the first stretch cut there", () => {
    expect(spansFrom(spans, 0)).toEqual(spans);
    expect(spansFrom(spans, 1)).toEqual([{ start: 1, end: 2 }, { start: 6, end: 8 }]);
    expect(spansFrom(spans, 2)).toEqual([{ start: 6, end: 8 }]);   // from the picture after the cut
    expect(spansFrom(spans, 4)).toEqual([]);                       // the end
  });
});
