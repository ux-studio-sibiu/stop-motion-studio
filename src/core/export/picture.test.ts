import { describe, expect, it } from "vitest";
import { pictureFileName } from "@/core/export";

describe("pictureFileName", () => {
  it("names the picture after the animation and its number, tidied like the other files", () => {
    expect(pictureFileName("Dino walk", 3)).toBe("Dino walk, frame 3.jpg");
    expect(pictureFileName("a/b", 1)).toBe("a b, frame 1.jpg");
    expect(pictureFileName("  ", 12)).toBe("animation, frame 12.jpg");
  });
});
