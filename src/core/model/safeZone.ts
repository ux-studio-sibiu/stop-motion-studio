import type { Project, SafeZone } from "./types";

// The safe zone's four sides (SafeZone: a share of the picture each, 0 for a side that cuts
// nothing). Dragged one at a time on the stage (with Shift), so the video and the GIF can be any
// size and shape inside the picture. Their export size in px: zoneRect (core/render/safeZone.ts).

export const MIN_INSIDE = 0.1;   // what's inside stays at least a tenth of the picture's width and height
export const NO_SAFE_ZONE: Readonly<SafeZone> = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

// Before the four sides: one band all round (safeMargin), 0 to 60 project px, 20 when an animation
// never set it. Only read now, for older animations and backups (safeZoneOf, the archive).
export const SAFE_MARGIN = 20;
export const MAX_SAFE_MARGIN = 60;

export function clampSafeMargin(margin: number): number {
  return Number.isFinite(margin) ? Math.min(MAX_SAFE_MARGIN, Math.max(0, Math.round(margin))) : SAFE_MARGIN;
}

export function safeMargin(project: Pick<Project, "safeMargin">): number {
  return project.safeMargin === undefined ? SAFE_MARGIN : clampSafeMargin(project.safeMargin);
}

const share = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0);
const tidy = (value: number) => Math.round(value * 1e9) / 1e9;   // no float dust: the same zone compares the same

// A zone with every side in range: none below 0, and opposite sides never closer than MIN_INSIDE
// (the second of each pair gives way). From anything (an old or hand-edited backup).
export function clampSafeZone(zone: Partial<Record<keyof SafeZone, unknown>>): SafeZone {
  const most = 1 - MIN_INSIDE;
  const top = Math.min(most, share(zone.top));
  const left = Math.min(most, share(zone.left));
  return { top: tidy(top), right: tidy(Math.min(most - left, share(zone.right))), bottom: tidy(Math.min(most - top, share(zone.bottom))), left: tidy(left) };
}

// Each side on a whole pixel of a picture this size, so the dotted line, the size shown and the
// file agree.
export function snapSafeZone(size: { width: number; height: number }, zone: SafeZone): SafeZone {
  const across = (value: number, length: number) => Math.round(value * length) / length;
  return clampSafeZone({ top: across(zone.top, size.height), right: across(zone.right, size.width), bottom: across(zone.bottom, size.height), left: across(zone.left, size.width) });
}

export const sameSafeZone = (a: SafeZone, b: SafeZone) => a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;

// The safe zone as it was before it had four sides: `margin` project px off the short sides (top
// and bottom of a wide picture), as large a share off the long sides, so what's inside keeps the
// picture's shape; its size even (H.264 needs that) and centred. 20 px of 1280 x 720: 1208 x 680.
export function centredZone(size: { width: number; height: number }, margin = SAFE_MARGIN): SafeZone {
  const { width, height } = size;
  const short = Math.min(width, height);
  const m = Math.max(0, Math.min(margin, Math.floor((short - 2) / 2)));
  const scale = (short - 2 * m) / short;
  const even = (n: number) => Math.max(2, Math.floor(n + 1e-9) - (Math.floor(n + 1e-9) % 2));
  const inside = { width: even(width * scale), height: even(height * scale) };
  const x = Math.floor((width - inside.width) / 2);
  const y = Math.floor((height - inside.height) / 2);
  return { top: y / height, right: (width - x - inside.width) / width, bottom: (height - y - inside.height) / height, left: x / width };
}

// An animation's safe zone: its own four sides, or for one made before they could be set, its old
// band all round (safeMargin, 20 px when it had none), exactly as it exported then.
export function safeZoneOf(project: Pick<Project, "width" | "height" | "safeZone" | "safeMargin">): SafeZone {
  return project.safeZone ? clampSafeZone(project.safeZone) : centredZone(project, safeMargin(project));
}
