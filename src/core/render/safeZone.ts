import { clampSafeZone, safeZoneOf, type Project, type SafeZone } from "../model";
import type { Rect } from "./fit";

// The safe zone: what the video and the GIF leave out of the picture, on each side (SafeZone,
// core/model/safeZone.ts). The stage shows it veiled, with a dotted line along each side, so a
// child frames the shot inside it, and wobbly edges (the table, the wall behind the set, a moved
// camera) don't end up in the film. Export (steps 25-27) crops to the part inside; everything else
// (capture, the renderer) keeps the whole picture, so a line moved back brings the edge back.

// What's inside a zone, in the picture's px: each side on a whole pixel, the width and height even
// (H.264 needs that, step 26), losing a pixel on the right or bottom when they aren't.
export function zoneRect(size: { width: number; height: number }, zone: SafeZone): Rect {
  const { top, right, bottom, left } = clampSafeZone(zone);
  const even = (n: number) => Math.max(2, n - (n % 2));
  const x = Math.round(left * size.width);
  const y = Math.round(top * size.height);
  const width = even(Math.max(2, size.width - x - Math.round(right * size.width)));
  const height = even(Math.max(2, size.height - y - Math.round(bottom * size.height)));
  return { x: Math.min(x, size.width - width), y: Math.min(y, size.height - height), width, height };
}

// An animation's exported part: inside its own safe zone. What every export uses.
export function projectExportRect(project: Pick<Project, "width" | "height" | "safeZone" | "safeMargin">): Rect {
  return zoneRect(project, safeZoneOf(project));
}
