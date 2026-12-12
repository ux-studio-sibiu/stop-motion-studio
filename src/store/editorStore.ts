import { createStore } from "zustand/vanilla";
import { clampAdjust, clampHold, clampSafeZone, cloneElements, cloneOverlays, copyOf, frameIndexAt, overlaysOf, safeZoneOf, soundsOf, sameAdjust, sameElements, sameFrame, sameOverlays, sameSafeZone, sameTransform, type Element, type Frame, type Overlay, type Project, type SafeZone } from "@/core/model";

// Live editor state (PLAN.md §1): what the studio is showing and doing right now.
// Metadata only: never Blobs, MediaStreams or DOM nodes. Photos live in the image cache
// (and IndexedDB from step 07); the camera stream lives in useCamera.
//
// Four slices, each a group of fields plus the actions that change them. They're plain
// sections of one store, so one action can update several slices in one step.

export type ProjectSlice = {
  project: Project | null;
  frames: Readonly<Record<string, Frame>>;   // by id; the order is project.frameIds
  loadProject: (project: Project, frames: Frame[]) => void;
  // Mirrors the saved project after a change (from storage, maybe from another tab).
  // The same project keeps its selection (minus deleted frames) and playback; a different
  // one is loaded fresh.
  syncProject: (project: Project, frames: Frame[]) => void;
  unloadProject: () => void;
};

// What's selected on the timeline is one of two things, never both (step 24):
//   pictures    `selection`: one or more (Shift- and Ctrl-click)
//   an overlay  a bar on the overlay track: the picked object (`selectedElement`) is an overlay's.
//               `selection` then holds the picture where it starts, so the stage shows it; the
//               timeline doesn't show that picture as selected (selectedOverlayId says which it is).
// Selecting pictures un-picks a bar; selectOverlay picks one.
export type SelectionSlice = {
  selection: readonly string[];              // selected frame ids
  select: (ids: readonly string[]) => void;
  clearSelection: () => void;
  selectOverlay: (overlayId: string) => void;
};

export type PlaybackSlice = {
  isPlaying: boolean;
  playhead: number;                          // ticks from the start (PLAN.md §3)
  loop: boolean;                             // start again at the end; each animation's own (remembered.ts)
  play: () => void;
  pause: () => void;
  seek: (tick: number) => void;
  setLoop: (loop: boolean) => void;
};

export type UiSlice = {
  timelineZoom: number;                      // px per second on the timeline
  setTimelineZoom: (pxPerSecond: number) => void;
  // Previews: values shown while an edit is in progress (a drag, a slider, key presses not saved
  // yet), by frame id. Only the screen uses them (withPreview); the saved frames are unchanged
  // until the command runs. An entry goes once the saved frame has that value (syncProject) or is
  // cleared. One each for a picture's length (step 13), its position (step 18) and its brightness
  // and contrast (step 20), and its bubbles (step 23); PREVIEWS says how each is kept in range and
  // compared.
  holdPreview: Preview<"hold">;
  previewHolds: (holds: Preview<"hold">) => void;
  clearHoldPreview: (ids?: readonly string[]) => void;
  transformPreview: Preview<"transform">;
  previewTransforms: (transforms: Preview<"transform">) => void;
  clearTransformPreview: (ids?: readonly string[]) => void;
  adjustPreview: Preview<"adjust">;
  previewAdjusts: (adjusts: Preview<"adjust">) => void;
  clearAdjustPreview: (ids?: readonly string[]) => void;
  elementsPreview: Preview<"elements">;
  previewElements: (elements: Preview<"elements">) => void;
  clearElementsPreview: (ids?: readonly string[]) => void;
  // The overlays (step 24) as they should look while one is dragged on the timeline or edited on
  // the stage: the whole list, or null when nothing is in progress. It goes once the saved project
  // has that list (syncProject), or is cleared.
  overlaysPreview: readonly Overlay[] | null;
  previewOverlays: (overlays: readonly Overlay[]) => void;
  clearOverlaysPreview: () => void;
  // Objects (step 23): the one picked on the stage or on the overlay track (its element's id); the
  // Objects tab shows its settings.
  selectedElement: string | null;
  selectElement: (id: string | null) => void;
  // The sound picked on the sound row (step 29b), its clip id: the Sounds tab shows its volume and
  // Delete. Its own pick, beside the timeline's selection. Gone when the saved project hasn't that sound.
  pickedSound: string | null;
  pickSound: (id: string | null) => void;
  // The object copied with Ctrl+C, to paste onto other pictures (step 24b): a copy of its own.
  // Kept when another animation opens, so things can be carried between animations; not after a
  // reload.
  clipboard: Element | null;
  setClipboard: (element: Element | null) => void;
  // See-through: the picture(s) before the next shot drawn faintly over the live camera.
  onionSkin: OnionSkin;
  setOnionSkin: (changes: Partial<OnionSkin>) => void;
  // The safe zone while one of its lines is being dragged on the stage (the stage shows it); null
  // otherwise. It goes once the saved project has that zone (syncProject), or is cleared.
  safeZonePreview: SafeZone | null;
  previewSafeZone: (zone: SafeZone | null) => void;
  // The side panel's open tab (its id). It also says which tools the stage shows: a tab's stage
  // tools (moving a picture for "picture") only work while it's open. null: the first tab.
  panelTab: string | null;
  setPanelTab: (id: string | null) => void;
  // Storage running out (step 21): a save failed for lack of space, or the device is past 80%.
  // The studio shows a message until it's closed (null).
  storageNotice: StorageNotice;
  setStorageNotice: (notice: StorageNotice) => void;
};

export type StorageNotice = "full" | "almost-full" | null;

// outline: the ghost as broad black-and-white shapes instead of a faint photo.
// difference (step 19): "spot the difference": what lines up goes black, what doesn't glows.
// One look at a time: outline and difference are never both on.
export type OnionSkin = { on: boolean; opacity: number; count: number; outline: boolean; difference: boolean };

export type EditorState = ProjectSlice & SelectionSlice & PlaybackSlice & UiSlice;

// The frame fields that can be previewed, and a preview of one: a value by frame id.
export type PreviewField = "hold" | "transform" | "adjust" | "elements";
export type Preview<F extends PreviewField> = Readonly<Record<string, Frame[F]>>;

// How each preview's values are kept in range, and when one is the same as the saved value.
const PREVIEWS: { [F in PreviewField]: { clean: (value: Frame[F]) => Frame[F]; same: (a: Frame[F], b: Frame[F]) => boolean } } = {
  hold: { clean: clampHold, same: (a, b) => a === b },
  transform: { clean: (transform) => ({ ...transform }), same: sameTransform },
  adjust: { clean: clampAdjust, same: sameAdjust },
  elements: { clean: cloneElements, same: sameElements },
};

export const MIN_TIMELINE_ZOOM = 40;
export const MAX_TIMELINE_ZOOM = 2560;   // 16 times the usual 160: a picture (1/8 s) 320 px wide
export const DEFAULT_TIMELINE_ZOOM = 160;   // a tick at the default 8 fps is 20 px wide
export const DEFAULT_LOOP = true;   // a new animation loops
export const DEFAULT_ONION_SKIN: OnionSkin = { on: false, opacity: 0.4, count: 1, outline: false, difference: false };

const EMPTY = { project: null, frames: {}, selection: [], isPlaying: false, playhead: 0, holdPreview: {}, transformPreview: {}, adjustPreview: {}, elementsPreview: {}, overlaysPreview: null, selectedElement: null, pickedSound: null } as const;

// A factory, so every test (and, if ever needed, a second studio) gets its own store.
export function createEditorStore() {
  return createStore<EditorState>()((set, get) => ({
    ...EMPTY,
    timelineZoom: DEFAULT_TIMELINE_ZOOM,
    loop: DEFAULT_LOOP,
    onionSkin: DEFAULT_ONION_SKIN,
    panelTab: null,
    clipboard: null,
    safeZonePreview: null,
    storageNotice: null,

    loadProject: (project, frames) => set({ ...EMPTY, project, frames: byId(frames) }),

    syncProject: (project, frames) => {
      const state = get();
      if (state.project?.id !== project.id) return state.loadProject(project, frames);
      // Frames that came back unchanged keep the objects the store has, so only what changed redraws.
      const next = byId(frames.map((frame) => (state.frames[frame.id] && sameFrame(state.frames[frame.id], frame) ? state.frames[frame.id] : frame)));
      const holdPreview = unsaved("hold", state.holdPreview, next);
      const transformPreview = unsaved("transform", state.transformPreview, next);
      const adjustPreview = unsaved("adjust", state.adjustPreview, next);
      const elementsPreview = unsaved("elements", state.elementsPreview, next);
      const safeZonePreview = state.safeZonePreview && !sameSafeZone(safeZoneOf(project), state.safeZonePreview) ? state.safeZonePreview : null;
      const overlaysPreview = state.overlaysPreview && !sameOverlays(overlaysOf(project), state.overlaysPreview) ? state.overlaysPreview : null;
      const pickedSound = state.pickedSound && soundsOf(project).some((clip) => clip.id === state.pickedSound) ? state.pickedSound : null;
      set({ project, frames: next, selection: state.selection.filter((id) => id in next), holdPreview, transformPreview, adjustPreview, elementsPreview, safeZonePreview, overlaysPreview, pickedSound });
    },

    unloadProject: () => set(EMPTY),

    pickSound: (id) => set({ pickedSound: id }),   // a sound just added may not be in the project yet: syncProject checks

    select: (ids) => {
      const state = get();
      set({ selection: [...new Set(ids)].filter((id) => id in state.frames), selectedElement: selectedOverlayId(state) ? null : state.selectedElement });
    },

    clearSelection: () => set({ selection: [], selectedElement: selectedOverlayId(get()) ? null : get().selectedElement }),

    selectOverlay: (overlayId) => {
      const state = get();
      const overlay = shownOverlays(state).find((item) => item.id === overlayId);
      if (!overlay) return;
      const frames = orderedFrames(state);
      const frame = frames[frameIndexAt(frames, overlay.start)];
      set({ selection: frame ? [frame.id] : [], selectedElement: overlay.element.id });
    },

    play: () => { if (get().project?.frameIds.length) set({ isPlaying: true }); },

    pause: () => set({ isPlaying: false }),

    seek: (tick) => set({ playhead: Number.isFinite(tick) ? Math.max(0, Math.round(tick)) : 0 }),

    setLoop: (loop) => set({ loop }),

    // Strength 10-90% (never invisible, never hiding the camera), 1 to 3 pictures back.
    setOnionSkin: (changes) => {
      const next = { ...get().onionSkin, ...changes };
      const difference = Boolean(next.difference) && !changes.outline;   // turning one look on turns the other off
      set({ onionSkin: { on: Boolean(next.on), outline: Boolean(next.outline) && !difference, difference, opacity: clamp(next.opacity, 0.1, 0.9, 0.4), count: Math.round(clamp(next.count, 1, 3, 1)) } });
    },

    setPanelTab: (id) => set({ panelTab: id || null }),

    // "Full" is the stronger message: an "almost full" estimate never replaces it.
    setStorageNotice: (notice) => { if (!(notice === "almost-full" && get().storageNotice === "full")) set({ storageNotice: notice }); },


    previewSafeZone: (zone) => set({ safeZonePreview: zone === null ? null : clampSafeZone(zone) }),

    setTimelineZoom: (pxPerSecond) => set({ timelineZoom: Math.min(MAX_TIMELINE_ZOOM, Math.max(MIN_TIMELINE_ZOOM, pxPerSecond)) }),

    previewHolds: (holds) => set({ holdPreview: added("hold", get().holdPreview, get().frames, holds) }),
    clearHoldPreview: (ids) => set({ holdPreview: without(get().holdPreview, ids) }),
    previewTransforms: (transforms) => set({ transformPreview: added("transform", get().transformPreview, get().frames, transforms) }),
    clearTransformPreview: (ids) => set({ transformPreview: without(get().transformPreview, ids) }),
    previewAdjusts: (adjusts) => set({ adjustPreview: added("adjust", get().adjustPreview, get().frames, adjusts) }),
    clearAdjustPreview: (ids) => set({ adjustPreview: without(get().adjustPreview, ids) }),
    previewElements: (elements) => set({ elementsPreview: added("elements", get().elementsPreview, get().frames, elements) }),
    clearElementsPreview: (ids) => set({ elementsPreview: without(get().elementsPreview, ids) }),
    previewOverlays: (overlays) => set({ overlaysPreview: cloneOverlays(overlays) }),
    clearOverlaysPreview: () => set({ overlaysPreview: null }),
    selectElement: (id) => set({ selectedElement: id }),
    setClipboard: (element) => set({ clipboard: element ? copyOf(element) : null }),
  }));
}

export type EditorStore = ReturnType<typeof createEditorStore>;

// The overlays as shown right now: with a change in progress, if there is one.
export function shownOverlays(state: Pick<EditorState, "project" | "overlaysPreview">): readonly Overlay[] {
  return state.overlaysPreview ?? overlaysOf(state.project);
}

// The overlay selected on the timeline (its id), or null when the selection is pictures (see
// SelectionSlice). A selector: a string, so components re-render only when it changes.
export function selectedOverlayId(state: Pick<EditorState, "project" | "overlaysPreview" | "selectedElement">): string | null {
  if (!state.selectedElement) return null;
  return shownOverlays(state).find((overlay) => overlay.element.id === state.selectedElement)?.id ?? null;
}

// The frames in animation order. Ids without a frame are skipped, the same way loading repairs
// drift between frameIds and the frames table (step 07). The same list back while neither the
// order nor the frames change (step 31): every component that draws pictures reads it on every
// change of the store, and with hundreds of pictures rebuilding and comparing it was the slow part.
let lastOrdered: { frameIds?: readonly string[]; frames?: EditorState["frames"]; list: Frame[] } = { list: [] };
export function orderedFrames(state: Pick<EditorState, "project" | "frames">): Frame[] {
  const frameIds = state.project?.frameIds;
  if (frameIds === lastOrdered.frameIds && state.frames === lastOrdered.frames) return lastOrdered.list;
  const list = (frameIds ?? []).flatMap((id) => state.frames[id] ?? []);
  lastOrdered = { frameIds, frames: state.frames, list };
  return list;
}

// The frames as they should look right now, with a preview's values in place (a length being
// resized, a picture being moved...). A plain function, applied while rendering (a selector
// making new objects every call would re-render forever). Frames without a preview are returned
// as they are.
export function withPreview<F extends PreviewField>(frames: readonly Frame[], field: F, preview: Preview<F>): Frame[] {
  return frames.map((frame) => (frame.id in preview ? { ...frame, [field]: preview[frame.id] } : frame));
}

// A preview with more values, kept in range; ids without a frame are left out.
function added<F extends PreviewField>(field: F, preview: Preview<F>, frames: Readonly<Record<string, Frame>>, values: Preview<F>): Preview<F> {
  const known = Object.entries(values).filter(([id]) => id in frames).map(([id, value]) => [id, PREVIEWS[field].clean(value)]);
  return { ...preview, ...Object.fromEntries(known) };
}

// A preview without these ids (all of them, without ids).
function without<T>(preview: Readonly<Record<string, T>>, ids?: readonly string[]): Readonly<Record<string, T>> {
  if (!ids) return {};
  const drop = new Set(ids);
  return Object.fromEntries(Object.entries(preview).filter(([id]) => !drop.has(id)));
}

// What's still to be saved, once the saved frames arrive: entries whose frame has that value go.
function unsaved<F extends PreviewField>(field: F, preview: Preview<F>, frames: Readonly<Record<string, Frame>>): Preview<F> {
  return Object.fromEntries(Object.entries(preview).filter(([id, value]) => id in frames && !PREVIEWS[field].same(frames[id][field], value)));
}

function byId(frames: Frame[]): Record<string, Frame> {
  return Object.fromEntries(frames.map((frame) => [frame.id, frame]));
}

function clamp(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
