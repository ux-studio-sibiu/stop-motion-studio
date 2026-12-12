import type { Element } from "./element";
import type { Overlay } from "./overlay";
import type { SoundClip } from "./sound";

// The animation data model (PLAN.md §3). Plain data: no classes, no methods, so it
// stores in IndexedDB, serialises to an archive and diffs for undo without conversion.

// The safe zone's four sides: how far in from each edge of the picture its dotted line is, as a share
// of the picture (top and bottom of its height, left and right of its width; 0: that side cuts nothing).
// What's inside the four lines is the video and the GIF. See core/model/safeZone.ts.
export type SafeZone = { top: number; right: number; bottom: number; left: number };

export type Project = {
  id: string;
  schemaVersion: number;
  name: string;
  width: number;           // working resolution in px; captures are resized to it
  height: number;
  fps: number;             // ticks per second; a frame lasts `hold` ticks
  // The safe zone: how much of the picture the video leaves out on each side (SafeZone). Missing in
  // older projects: then their safeMargin, the same band all round. Read it with safeZoneOf().
  safeZone?: SafeZone;
  // Before the safe zone had four sides: one band along every edge, in project px (0-60), the
  // picture's shape kept. Missing: SAFE_MARGIN (20). Only read now, for older projects (safeZoneOf).
  safeMargin?: number;
  frameIds: string[];      // the order of the animation
  // Objects that live in time (step 24), on the timeline's second track. Missing in older
  // projects: none then. Read it with overlaysOf().
  overlays?: Overlay[];
  // Sound effects in time (step 29b), on the timeline's bottom row. Missing in older projects:
  // none then. Read it with soundsOf().
  sounds?: SoundClip[];
  createdAt: number;       // ms since epoch
  updatedAt: number;
};

// Position relative to the project: x / y are fractions of width / height (0.1 = 10% right),
// so a transform survives a change of working resolution.
export type Transform = {
  x: number;
  y: number;
  scale: number;           // 1 = fits the frame
  rotation: number;        // degrees, clockwise
  flipX: boolean;
  flipY: boolean;
};

// Non-destructive: the photo is never changed, these are applied when rendering. 1 = unchanged.
export type Adjust = {
  brightness: number;
  contrast: number;
};

export type Frame = {
  id: string;
  projectId: string;
  imageId: string;         // several frames may share one image (duplicate / hold)
  hold: number;            // whole ticks on screen, >= 1
  transform: Transform;
  adjust: Adjust;
  elements: Element[];     // speech bubbles and the like, on this picture only (step 23)
  // An empty picture (no photo): see-through, so behind it the stage shows a checkerboard and a
  // GIF is transparent. Its image is a fully see-through PNG, so it's stored, copied and backed up
  // like any picture. Missing: a photo.
  empty?: boolean;
  // Left out of playing and of the arrow keys' walk along the timeline, but kept on it (a tick
  // on the picture): a take to come back to. Missing: it plays.
  skipped?: boolean;
};

export type StoredImage = {
  id: string;
  projectId: string;
  blob: Blob;
  width: number;
  height: number;
  createdAt: number;
};

export type StoredThumb = {
  imageId: string;
  projectId: string;
  blob: Blob;
};

// A sound a child recorded with the microphone (step 33), kept with its animation: the audio as
// the browser recorded it (WebM or MP4), its name in the Sounds tab and its length.
export type StoredRecording = {
  id: string;
  projectId: string;
  blob: Blob;
  name: string;
  seconds: number;
  createdAt: number;
};
