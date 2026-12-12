import { describe, expect, it } from "vitest";
import { inOrder, insertIndexAfter, selectRange, shownIndex, stepAlong, toggleInSelection } from "@/core/model";

const order = ["a", "b", "c", "d", "e"];

describe("selectRange", () => {
  it("selects everything between the anchor and the target, either way", () => {
    expect(selectRange(order, "b", "d")).toEqual(["b", "c", "d"]);
    expect(selectRange(order, "d", "b")).toEqual(["b", "c", "d"]);
    expect(selectRange(order, "c", "c")).toEqual(["c"]);
  });

  it("selects only the target without a usable anchor", () => {
    expect(selectRange(order, undefined, "c")).toEqual(["c"]);
    expect(selectRange(order, "gone", "c")).toEqual(["c"]);
    expect(selectRange(order, "a", "gone")).toEqual([]);
  });
});

describe("toggleInSelection", () => {
  it("adds or removes one picture, keeping timeline order", () => {
    expect(toggleInSelection(order, ["d"], "b")).toEqual(["b", "d"]);
    expect(toggleInSelection(order, ["b", "d"], "b")).toEqual(["d"]);
  });
});

describe("inOrder", () => {
  it("sorts ids into timeline order and drops unknown ones", () => {
    expect(inOrder(order, ["e", "x", "a"])).toEqual(["a", "e"]);
  });
});

describe("insertIndexAfter", () => {
  it("puts the next picture after the rightmost selected one", () => {
    expect(insertIndexAfter(order, ["b"])).toBe(2);
    expect(insertIndexAfter(order, ["d", "a"])).toBe(4);
    expect(insertIndexAfter(order, ["e"])).toBe(5);
  });

  it("puts it at the end with nothing selected", () => {
    expect(insertIndexAfter(order, [])).toBe(5);
    expect(insertIndexAfter([], [])).toBe(0);
  });
});

describe("shownIndex", () => {
  it("is the rightmost selected picture, or the last when none is selected, or -1 with none", () => {
    expect(shownIndex(["a", "b", "c"], ["c", "a"])).toBe(2);
    expect(shownIndex(["a", "b", "c"], ["a"])).toBe(0);
    expect(shownIndex(["a", "b", "c"], [])).toBe(2);
    expect(shownIndex(["a", "b"], ["gone"])).toBe(1);
    expect(shownIndex([], [])).toBe(-1);
  });
});

describe("stepAlong (the arrow keys)", () => {
  const order = ["a", "b", "c", "d", "e"];
  const skipped = (id: string) => id === "b" || id === "c";

  it("steps over skipped pictures, both ways", () => {
    expect(stepAlong(order, 0, 1, skipped)).toBe(3);   // a → d
    expect(stepAlong(order, 3, -1, skipped)).toBe(0);  // d → a
    expect(stepAlong(order, 3, 1, skipped)).toBe(4);
  });

  it("stops at the last picture along, or goes round with wrap", () => {
    expect(stepAlong(order, 4, 1, skipped)).toBe(4);
    expect(stepAlong(order, 4, 1, skipped, true)).toBe(0);
    expect(stepAlong(["b", "a"], 1, -1, skipped)).toBe(1);   // only skipped ones before it: stays
  });

  it("from a skipped picture, or from none, goes to the nearest that plays", () => {
    expect(stepAlong(order, 1, 1, skipped)).toBe(3);
    expect(stepAlong(order, 2, -1, skipped)).toBe(0);
    expect(stepAlong(order, -1, 1, skipped)).toBe(0);
    expect(stepAlong(order, -1, -1, skipped)).toBe(4);
    expect(stepAlong(["b", "c"], -1, 1, skipped)).toBe(-1);   // all skipped: nowhere to go
  });
});
