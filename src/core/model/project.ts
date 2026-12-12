import { newId } from "./ids";
import { cloneElements, sameElements, type Element } from "./element";
import type { Adjust, Frame, Project, Transform } from "./types";

// Bump when the stored shape changes, together with a Dexie migration (step 06+)
// and an archive upgrade (step 27).
export const SCHEMA_VERSION = 1;

export const DEFAULT_WIDTH = 1280;
export const DEFAULT_HEIGHT = 720;
// The largest working resolution: 1920 on the long side, 1080 on the short one, whichever way up
// (an upright animation, taken with a phone held upright, is 720 x 1280).
export const MAX_WIDTH = 1920;
export const MAX_HEIGHT = 1080;

export const DEFAULT_FPS = 8;
export const MIN_FPS = 1;
export const MAX_FPS = 30;
export const FPS_OPTIONS = [5, 8, 10, 12, 15] as const;   // what the speed control offers

export const DEFAULT_TRANSFORM: Readonly<Transform> = Object.freeze({ x: 0, y: 0, scale: 1, rotation: 0, flipX: false, flipY: false });
export const DEFAULT_ADJUST: Readonly<Adjust> = Object.freeze({ brightness: 1, contrast: 1 });
// Brightness and contrast (step 20), as factors: 1 is the photo as taken. 50% to 150% is enough to
// rescue a dark or flat shot without turning it into a white or black page.
export const MIN_ADJUST = 0.5;
export const MAX_ADJUST = 1.5;

export const DEFAULT_NAME = "My animation";
export const MAX_NAME_LENGTH = 60;

// A project name as typed: spaces tidied, capped so it fits a card, never empty.
export function cleanName(name: string): string {
  const tidy = name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
  return tidy || DEFAULT_NAME;
}

type ProjectOptions = { name?: string; width?: number; height?: number; fps?: number; now?: number };

export function createProject({ name = DEFAULT_NAME, width = DEFAULT_WIDTH, height = DEFAULT_HEIGHT, fps = DEFAULT_FPS, now = Date.now() }: ProjectOptions = {}): Project {
  return {
    id: newId(),
    schemaVersion: SCHEMA_VERSION,
    name: cleanName(name),
    ...projectSize(width, height),
    fps: clampFps(fps),
    frameIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

type FrameOptions = { hold?: number; transform?: Partial<Transform>; adjust?: Partial<Adjust>; elements?: Element[]; empty?: boolean };

export function createFrame(projectId: string, imageId: string, { hold = 1, transform, adjust, elements = [], empty = false }: FrameOptions = {}): Frame {
  return {
    id: newId(),
    projectId,
    imageId,
    hold: clampHold(hold),
    transform: { ...DEFAULT_TRANSFORM, ...transform },
    adjust: { ...DEFAULT_ADJUST, ...adjust },
    elements: cloneElements(elements),
    ...(empty ? { empty: true } : {}),
  };
}

// An exact copy with a new id: same picture (shared, not copied), same length, position,
// brightness and bubbles. Nested objects are copied, never shared, so moving the copy can't move the
// source. Every field added to Frame must be handled here; a test fails if a nested object
// is shared or a field goes missing.
export function cloneFrame(frame: Frame): Frame {
  return { ...frame, id: newId(), transform: { ...frame.transform }, adjust: { ...frame.adjust }, elements: cloneElements(frame.elements) };
}

export function clampFps(fps: number): number {
  return Number.isFinite(fps) ? Math.min(MAX_FPS, Math.max(MIN_FPS, Math.round(fps))) : DEFAULT_FPS;
}

export function clampHold(hold: number): number {
  return Number.isFinite(hold) ? Math.max(1, Math.round(hold)) : 1;
}

// An animation's size: even (H.264, step 26 needs that), the long side at most MAX_WIDTH and the
// short one at most MAX_HEIGHT, either way up. Unreadable: the default.
export function projectSize(width: number, height: number): { width: number; height: number } {
  const w = Number.isFinite(width) ? width : DEFAULT_WIDTH;
  const h = Number.isFinite(height) ? height : DEFAULT_HEIGHT;
  const upright = h > w;
  return { width: evenSize(w, upright ? MAX_HEIGHT : MAX_WIDTH), height: evenSize(h, upright ? MAX_WIDTH : MAX_HEIGHT) };
}

// The animation's shape for a device held upright or not: the same two sides, the long one
// across or up. An empty animation takes it in the capture view, so its pictures fill the screen.
export function shapeFor(size: { width: number; height: number }, upright: boolean): { width: number; height: number } {
  const long = Math.max(size.width, size.height);
  const short = Math.min(size.width, size.height);
  return upright ? { width: short, height: long } : { width: long, height: short };
}

// The shape as two small whole numbers (1280 x 720: 16 and 9; 720 x 1280: 9 and 16), for the
// stage's CSS to size its frame in whole pixels. A shape with no small terms keeps its own sides.
export function shapeTerms(size: { width: number; height: number }): { width: number; height: number } {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(size.width, size.height) || 1;
  const terms = { width: size.width / divisor, height: size.height / divisor };
  return terms.width <= 64 && terms.height <= 64 ? terms : { width: size.width, height: size.height };
}

export const isUpright = (size: { width: number; height: number }): boolean => size.height > size.width;

function evenSize(size: number, max: number): number {
  const whole = Number.isFinite(size) ? Math.min(max, Math.max(2, Math.round(size))) : max;
  return whole - (whole % 2);
}

// Brightness and contrast kept between 50% and 150%, in steps of 1%; anything unreadable is 100%.
export function clampAdjust(adjust: Partial<Adjust>): Adjust {
  const keep = (value: number | undefined) => (Number.isFinite(value) ? Math.round(Math.min(MAX_ADJUST, Math.max(MIN_ADJUST, value!)) * 100) / 100 : 1);
  return { brightness: keep(adjust.brightness), contrast: keep(adjust.contrast) };
}

export function sameAdjust(a: Adjust, b: Adjust): boolean {
  return a.brightness === b.brightness && a.contrast === b.contrast;
}

// Whether two frames are the same in every detail, exactly (no rounding allowed): a frame read
// back from storage after a save that didn't touch it (step 31: the store keeps the one it has).
export function sameFrame(a: Frame, b: Frame): boolean {
  const ta = a.transform;
  const tb = b.transform;
  return a.id === b.id && a.projectId === b.projectId && a.imageId === b.imageId && a.hold === b.hold && Boolean(a.empty) === Boolean(b.empty) && Boolean(a.skipped) === Boolean(b.skipped)
    && ta.x === tb.x && ta.y === tb.y && ta.scale === tb.scale && ta.rotation === tb.rotation && ta.flipX === tb.flipX && ta.flipY === tb.flipY
    && sameAdjust(a.adjust, b.adjust) && sameElements(a.elements ?? [], b.elements ?? []);
}
