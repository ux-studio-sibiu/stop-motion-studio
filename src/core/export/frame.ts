import { frameStarts } from "../model/timing";
import { renderAt, type ImageSource, type RenderResult, type Scene } from "../render/renderer";
import { scratchCanvas } from "../render/scratch";
import type { Rect } from "../render/fit";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// The three canvases an export draws through: the whole picture at the project's size, the
// exported part of it at the same scale, and the file's size.
export type ExportCanvases = { full: Ctx; crop: Ctx; out: Ctx };

// One picture of an export (a GIF, a video, a card): the animation at `tick`, drawn whole at the
// project's size (through renderAt, like the stage and playback), then only its exported part
// (`rect`: inside the safe zone, projectExportRect) scaled to the file's size. So what's inside the dotted
// line on the stage is exactly what the file shows.
// The part is cut out first, at full size (no scaling, so nothing is blended), then scaled: scaling
// straight from the whole picture would blend in a little of what's just outside the line.
// `crop` must be rect's size.
export function drawExportFrame({ full, crop, out }: ExportCanvases, scene: Scene, images: ImageSource, tick: number, rect: Rect): RenderResult {
  const result = renderAt(full, scene, images, tick);
  crop.save();
  crop.setTransform(1, 0, 0, 1, 0, 0);
  crop.clearRect(0, 0, crop.canvas.width, crop.canvas.height);   // an empty picture is see-through: nothing of the one before may stay
  crop.drawImage(full.canvas, -rect.x, -rect.y);
  crop.restore();
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.imageSmoothingEnabled = true;
  out.imageSmoothingQuality = "high";
  out.clearRect(0, 0, out.canvas.width, out.canvas.height);
  out.drawImage(crop.canvas, 0, 0, out.canvas.width, out.canvas.height);
  out.restore();
  return result;
}

// The size of a file `width` wide at most, never wider than the exported part, its shape kept:
// a card's cover and preview (COVER_WIDTH), or the part as it is (no width).
export function exportSize(rect: Rect, width = rect.width): { width: number; height: number } {
  const wide = Math.max(1, Math.min(width, rect.width));
  return { width: wide, height: Math.max(1, Math.round((wide * rect.height) / rect.width)) };
}

// The two canvases an export draws through before `out` (the file's size): the whole picture and
// the exported part. null where there's no canvas.
export function exportCanvases(scene: Pick<Scene, "width" | "height">, rect: Rect, out: Ctx): ExportCanvases | null {
  const full = scratchCanvas(scene.width, scene.height);
  const crop = scratchCanvas(rect.width, rect.height);
  return full && crop ? { full, crop, out } : null;
}

// One picture on its own, as the video shows it: picture `index` (in animation order), with the
// overlays showing as it starts, drawn into `out`. A card's cover, Export frame as JPG.
export function drawExportPicture(out: Ctx, scene: Scene, images: ImageSource, index: number, rect: Rect): RenderResult | null {
  const canvases = exportCanvases(scene, rect, out);
  const tick = frameStarts(scene.frames)[index];
  return canvases && tick !== undefined ? drawExportFrame(canvases, scene, images, tick, rect) : null;
}
