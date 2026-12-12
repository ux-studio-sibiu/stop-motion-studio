"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { captureFrame } from "@/adapters/camera/capture";
import { playNotes, primeAudio } from "@/adapters/sound/sound";
import { addFrames, type Command } from "@/core/commands";
import { createFrame, inOrder, newId } from "@/core/model";
import { SHUTTER } from "@/core/sound";
import { editorStore } from "@/store/useEditor";
import { CLICKER_KEYS, keyIsTheirs, parkKeyboard, watchPointerFocus } from "./keyboard";
import { thumbs } from "./media";
import { remembered } from "./remembered";
import type { Camera } from "./useCamera";
import { checkStorage } from "./useStorageWatch";

// Taking a picture: grab the live video, save the photo, its thumbnail and a new frame right
// after the selected picture (or at the end) in one transaction. It's a command (addFrames), so
// undo takes it back. The timeline updates from storage (useProject), so a capture shows up the
// same way whether it was taken here or in another tab. With `sound` on, the splat says the
// picture was saved (step 29).
//
// The keys that take one (pictureKey):
// - Space, unless a field or a button reached with the keyboard has it (keyIsTheirs). A button
//   only clicked keeps the keyboard but not Space, or Play, clicked earlier, would start playing.
// - Tab: a wireless presenter's "hyperlink" button sends it, so a child can take pictures from a
//   distance. Tab means a picture everywhere, a field being typed in too (the user's call);
//   Shift+Tab still moves the focus.
// - A remote's buttons (`remoteKeys`: a clicker's Page Down; the capture view adds a phone
//   remote's, keyboard.ts), like Tab, unless a field or a keyboard-reached button has them.
// A key taken is the studio's alone: heard first (the capture phase) and stopped there, so a
// browser extension listening for Tab (HARPA AI) never gets it. And the keyboard is parked on the
// screen itself (parkKeyboard): no focus ring is left on a button, and a clicked one lets go.
//
// With `camera` given (the studio), Tab and a remote also work while the camera can't take a
// picture (another tab open, or the camera off): the Camera tab opens, the camera turns on, and
// as soon as it shows a picture, one is taken (askForPicture). Without it (the capture view),
// those keys are left alone then.
//
// A key held down takes one picture, not a stream. That's told by timing (newPress), not by the
// browser's `repeat` flag: some remotes never send the key's release, so the browser marks every
// press after the first as held, and the remote would take one picture, then none.
export function useCapture(video: RefObject<HTMLVideoElement | null>, enabled: boolean, run: (command: Command) => Promise<unknown>, { sound = true, remoteKeys = CLICKER_KEYS, camera }: { sound?: boolean; remoteKeys?: readonly string[]; camera?: Camera } = {}) {
  const [capturing, setCapturing] = useState(false);
  const busy = useRef(false);
  const previous = useRef<{ selection: readonly string[]; frameId: string } | null>(null);

  const capture = useCallback(async () => {
    const element = video.current;
    const project = editorStore.getState().project;
    if (!enabled || !element || !project || busy.current) return;
    if (sound) primeAudio();   // now, while the press is handled (Safari), for the splat after the save

    editorStore.getState().pause();   // the stage goes back to the live camera for the shot
    busy.current = true;
    setCapturing(true);
    try {
      const shot = await captureFrame(element, project, remembered.cameraFraming(project.id).read());   // as framed in the Camera tab
      if (editorStore.getState().project?.id !== project.id) return;   // left the project meanwhile

      const imageId = newId();
      const frame = createFrame(project.id, imageId);
      const { selection } = editorStore.getState();
      // After the rightmost selected picture. The capture selects itself, but only once storage
      // reports it back; if the selection hasn't changed since the previous capture, that report
      // is still on its way, so go after the previous capture instead.
      const after = previous.current?.selection === selection ? previous.current.frameId : inOrder(project.frameIds, selection).at(-1);
      previous.current = { selection, frameId: frame.id };

      thumbs.put(imageId, shot.thumb);   // in memory before the save, so the update finds it
      const saved = await run(addFrames(project.id, {
        after,
        frames: [frame],
        images: [{ id: imageId, projectId: project.id, blob: shot.image, width: shot.width, height: shot.height, createdAt: Date.now() }],
        thumbs: [{ imageId, projectId: project.id, blob: shot.thumb }],
      }));
      if (saved) {
        if (sound) playNotes(SHUTTER);
        void checkStorage();   // every picture brings the device closer to full
      }
    } catch (error) {
      console.warn("Capture failed", error);   // no frame yet (a failed save shows its own message: useHistory)
    } finally {
      busy.current = false;
      setCapturing(false);
    }
  }, [video, enabled, run, sound]);

  const latest = useRef<() => Promise<void>>(async () => {});   // capture, for a picture taken later (usePictureWhenLive)
  useEffect(() => { latest.current = capture; }, [capture]);
  const askForPicture = usePictureWhenLive(camera, enabled, video, latest);
  const lastKey = useRef({ key: "", at: -Infinity });   // the last press (newPress): kept across re-renders, or a hold would look like new presses
  const switches = Boolean(camera);   // Tab can bring the camera on (not the camera object: a new one each render)

  useEffect(() => {
    watchPointerFocus();   // for keyIsTheirs: which button was only clicked
    const onKey = (event: KeyboardEvent) => {
      if (!pictureKey(event, enabled || switches, enabled, remoteKeys)) return;
      event.stopImmediatePropagation();   // the studio's: no extension or other listener acts on it
      event.preventDefault();             // don't scroll the page, move the focus or press a button
      parkKeyboard();                     // nothing keeps the keyboard or its focus ring
      if (!newPress(lastKey.current, event)) return;
      if (enabled) void capture();
      else askForPicture();
    };
    window.addEventListener("keydown", onKey, { capture: true });   // first, before the page's (and extensions') own listeners
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [capture, enabled, switches, askForPicture, remoteKeys]);

  return { capture, capturing };
}

// Whether a key press means "take a picture" (see useCapture). `ready`: a picture can be taken,
// now or once the camera is on; `live`: now. Space only takes one now (it doesn't switch tabs).
function pictureKey(event: KeyboardEvent, ready: boolean, live: boolean, remoteKeys: readonly string[]): boolean {
  if (!ready) return false;
  if (event.code === "Space") return live && !keyIsTheirs(event.target);
  if (remoteKeys.includes(event.key)) return !keyIsTheirs(event.target);
  return event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
}

const WAIT = 10_000;   // ms: a picture asked for longer ago than this (the camera was refused, say) is dropped
const SETTLE = 400;    // ms after the first frame: a camera's first frames are often dark while it adjusts

// A picture asked for while the camera can't take one: the Camera tab opens (which turns the
// camera on), or in the Camera tab with the camera off, it's started; once it can take pictures
// and shows one, the picture is taken. It stays asked for until it's taken: a real camera often
// goes live, then restarts once (a better camera picked) before it settles.
function usePictureWhenLive(camera: Camera | undefined, canCapture: boolean, video: RefObject<HTMLVideoElement | null>, capture: RefObject<() => Promise<void>>) {
  const askedAt = useRef(0);
  const now = useRef(camera);
  useEffect(() => { now.current = camera; });

  const ask = useCallback(() => {
    askedAt.current = Date.now();
    const state = editorStore.getState();
    const status = now.current?.status;
    if ((state.panelTab ?? "camera") !== "camera") state.setPanelTab("camera");
    else if (status !== "live" && status !== "asking") now.current?.start();
  }, []);

  useEffect(() => {
    if (!canCapture || !askedAt.current) return;
    if (Date.now() - askedAt.current >= WAIT) { askedAt.current = 0; return; }
    let cancelled = false;
    let timer = 0;
    void firstFrame(video.current).then((ready) => {
      if (cancelled || !ready) return;
      timer = window.setTimeout(() => {
        if (cancelled) return;
        askedAt.current = 0;   // taken now: not again
        void capture.current();
      }, SETTLE);
    });
    return () => { cancelled = true; clearTimeout(timer); };   // the camera stopped first: still asked for, tried again when it's back
  }, [canCapture, capture, video]);   // capture: the ref, the same each time

  return ask;
}

// Resolves when the video shows a picture (true), or after a few seconds without one (false).
function firstFrame(element: HTMLVideoElement | null): Promise<boolean> {
  if (!element) return Promise.resolve(false);
  if (element.videoWidth && element.readyState >= 2) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = (ready: boolean) => { element.removeEventListener("loadeddata", onData); clearTimeout(timer); resolve(ready); };
    const onData = () => done(Boolean(element.videoWidth));
    const timer = setTimeout(() => done(Boolean(element.videoWidth)), 4000);
    element.addEventListener("loadeddata", onData);
  });
}

// A held key repeats every few dozen ms; a new press comes much later. So a keydown is a new press
// when it isn't marked as a repeat, or when the same key's last keydown was long enough ago that it
// can't be a held key's repeat (a remote that never reports the release marks them all repeats).
const HELD_REPEAT = 250;   // ms: browsers repeat a held key every ~30-50 ms, after a ~500 ms wait
function newPress(last: { key: string; at: number }, event: KeyboardEvent): boolean {
  const now = performance.now();
  const fresh = !event.repeat || last.key !== event.key || now - last.at > HELD_REPEAT;
  last.key = event.key;
  last.at = now;
  return fresh;
}
