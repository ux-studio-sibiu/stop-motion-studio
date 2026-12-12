import { describe, expect, it } from "vitest";
import { centredZone, createFrame } from "@/core/model";
import { drawExportFrame, drawExportPicture, exportSize } from "@/core/export/frame";
import { zoneRect, type DrawableImage } from "@/core/render";

const bandRect = (size: { width: number; height: number }, margin: number) => zoneRect(size, centredZone(size, margin));   // the safe zone as a band all round

// The exported picture, on a real canvas: only the part inside the safe zone, scaled to the file.
// (The safe zone keeps the picture's shape, so its sides are further in than 20 px: see centredZone.)
// The source has a 20 px red band all round and is green inside, so a corner pixel that isn't
// green means the band got in.

const W = 160;
const H = 90;

function banded(): DrawableImage {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgb(255,0,0)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgb(0,255,0)";
  ctx.fillRect(20, 20, W - 40, H - 40);
  return canvas;
}

function context(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}

const pixel = (ctx: CanvasRenderingContext2D, x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)];

describe("drawExportFrame", () => {
  it("keeps only what's inside the safe zone, scaled to the file: its corners come from 20 px in", () => {
    const image = banded();
    const scene = { width: W, height: H, frames: [createFrame("p", "photo")] };
    const rect = bandRect(scene, 20);   // 88 × 50 from (36, 20): the picture's shape, inside the band
    const out = context(60, 26);
    const result = drawExportFrame({ full: context(W, H), crop: context(rect.width, rect.height), out }, scene, () => image, 0, rect);
    expect(result.missing).toBe(false);
    for (const [x, y] of [[0, 0], [59, 0], [0, 25], [59, 25], [30, 13]]) expect(pixel(out, x, y)).toEqual([0, 255, 0]);
  });

  it("with no safe zone, the band is in the file", () => {
    const image = banded();
    const scene = { width: W, height: H, frames: [createFrame("p", "photo")] };
    const out = context(80, 46);
    const rect = bandRect(scene, 0);
    drawExportFrame({ full: context(W, H), crop: context(rect.width, rect.height), out }, scene, () => image, 0, rect);
    expect(pixel(out, 1, 1)).toEqual([255, 0, 0]);
  });
  it("leaves an empty picture see-through, with nothing of the picture before it left behind", () => {
    const blank = context(W, H).canvas;   // a see-through picture
    const photo = createFrame("p", "photo");
    const empty = { ...createFrame("p", "blank", { empty: true }), id: "empty" };
    const scene = { width: W, height: H, frames: [photo, empty] };
    const rect = bandRect(scene, 20);
    const canvases = { full: context(W, H), crop: context(rect.width, rect.height), out: context(60, 26) };
    const images = (id: string) => (id === "photo" ? banded() : blank) as DrawableImage;
    drawExportFrame(canvases, scene, images, 0, rect);   // the photo first...
    expect(canvases.out.getImageData(30, 13, 1, 1).data[3]).toBe(255);
    drawExportFrame(canvases, scene, images, 1, rect);   // ...then the empty one
    expect(canvases.out.getImageData(30, 13, 1, 1).data[3]).toBe(0);
    expect(canvases.out.getImageData(0, 0, 1, 1).data[3]).toBe(0);
  });
});

describe("drawExportPicture", () => {
  const plain = (colour: string): DrawableImage => {
    const ctx = context(W, H);
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, W, H);
    return ctx.canvas;
  };

  it("draws the picture asked for, at its start, even after a long-held one", () => {
    const red = createFrame("p", "red", { hold: 5 });
    const blue = createFrame("p", "blue");
    const scene = { width: W, height: H, frames: [red, blue] };
    const rect = bandRect(scene, 0);
    const out = context(rect.width, rect.height);
    const images = (id: string) => plain(id === "red" ? "rgb(255,0,0)" : "rgb(0,0,255)");
    expect(drawExportPicture(out, scene, images, 1, rect)?.missing).toBe(false);
    expect(pixel(out, 80, 45)).toEqual([0, 0, 255]);
    expect(drawExportPicture(out, scene, images, 2, rect)).toBeNull();   // no such picture
  });
});

describe("exportSize", () => {
  it("is the exported part, or narrower with its shape kept, never wider", () => {
    const rect = { x: 36, y: 20, width: 1208, height: 680 };
    expect(exportSize(rect)).toEqual({ width: 1208, height: 680 });
    expect(exportSize(rect, 640)).toEqual({ width: 640, height: 360 });
    expect(exportSize(rect, 4000)).toEqual({ width: 1208, height: 680 });
  });
});
