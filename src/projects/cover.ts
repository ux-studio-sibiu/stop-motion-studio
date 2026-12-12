"use client";

import { appRepository } from "@/adapters/storage/appRepository";
import { drawExportPicture, exportSize } from "@/core/export/frame";
import { overlaysOf, type Project } from "@/core/model";
import { projectExportRect, type DrawableImage } from "@/core/render";

// A card's cover: the animation's first picture (the first not skipped) as a video of it would start, so only what's
// inside the safe zone, with the picture's position, look, objects and the objects in time
// showing then. The card shows it whole and centred, dark grey filling the rest of its box
// (projects.scss), whatever the zone's shape.
// Drawn from the full-size photo at COVER_WIDTH, so it's sharp on the card (also on a
// high-density screen), not the timeline's small thumbnail scaled up. A JPEG, or a PNG when the
// first picture is empty (see-through). null when there's no picture, or it can't be drawn.
export const COVER_WIDTH = 640;

export async function renderCover(project: Project): Promise<Blob | null> {
  const repository = appRepository();
  const loaded = await repository.loadProject(project.id);
  const byId = new Map(loaded?.frames.map((frame) => [frame.id, frame]));
  const ordered = loaded?.project.frameIds.flatMap((id) => byId.get(id) ?? []) ?? [];
  const first = ordered.find((frame) => !frame.skipped) ?? ordered[0];   // the first that plays, as the video starts
  if (!loaded || !first) return null;
  const stored = await repository.getImage(first.imageId);
  if (!stored) return null;
  const rect = projectExportRect(loaded.project);
  const scene = { width: loaded.project.width, height: loaded.project.height, frames: [first], overlays: overlaysOf(loaded.project) };
  return redrawn(stored, () => exportSize(rect, COVER_WIDTH), (out, bitmap) => Boolean(drawExportPicture(out, scene, () => bitmap as DrawableImage, 0, rect)), first.empty);
}

// The cover when it can't be drawn from the photo (renderCover failed): the first picture's small
// timeline thumbnail, cut to the safe zone like the drawn one, so the card looks the same (only the
// zone, grey round it), just softer. The thumbnail as it is if even that fails.
export async function thumbCover(project: Project, thumb: Blob): Promise<Blob> {
  const rect = projectExportRect(project);
  const scale = (bitmap: ImageBitmap) => ({ x: bitmap.width / project.width, y: bitmap.height / project.height });   // the thumbnail is the whole picture, smaller
  const cut = await redrawn(thumb, (bitmap) => {
    const { x, y } = scale(bitmap);
    return { width: Math.max(1, Math.round(rect.width * x)), height: Math.max(1, Math.round(rect.height * y)) };
  }, (out, bitmap) => {
    const { x, y } = scale(bitmap);
    out.drawImage(bitmap, rect.x * x, rect.y * y, rect.width * x, rect.height * y, 0, 0, out.canvas.width, out.canvas.height);
    return true;
  }).catch(() => null);
  return cut ?? thumb;
}

// `source` opened and drawn on a new canvas of `size` by `draw` (false: it couldn't), then saved: a
// JPEG, or a PNG to keep see-through parts. null where there's no canvas or nothing was drawn.
async function redrawn(source: Blob, size: (bitmap: ImageBitmap) => { width: number; height: number }, draw: (out: OffscreenCanvasRenderingContext2D, bitmap: ImageBitmap) => boolean, png = false): Promise<Blob | null> {
  const bitmap = await createImageBitmap(source);
  try {
    const { width, height } = size(bitmap);
    const out = new OffscreenCanvas(width, height).getContext("2d");
    if (!out || !draw(out, bitmap)) return null;
    return await out.canvas.convertToBlob(png ? { type: "image/png" } : { type: "image/jpeg", quality: 0.85 });
  } finally {
    bitmap.close();
  }
}
