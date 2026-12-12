"use client";

import { useEffect } from "react";
import { frameIndexAt, frameStarts, inOrder, playLength, playSpans, playTickAt, soundsInPlay, soundsOf, spansFrom, timelineTick, totalTicks } from "@/core/model";
import { soundSeconds } from "@/core/sound";
import { playSounds } from "@/adapters/sound/sound";
import { readClock, startClock } from "@/core/playback/clock";
import { orderedFrames } from "@/store/editorStore";
import { editorStore, useEditor } from "@/store/useEditor";
import { ownsKey } from "./keyboard";
import { bitmaps } from "./media";

const PRELOAD = 4;   // pictures decoded ahead of the playhead

// Plays the animation while the store says so (isPlaying). Each animation frame reads the
// clock and moves the playhead; the stage draws whatever is at the playhead.
//   - It starts from the selected picture, or from the start.
//   - It plays the frames as they were when Play was pressed (a snapshot); changing the speed
//     or the loop setting starts it again from where it is.
//   - Pausing selects the picture it stopped on, so the stage and timeline agree; reaching the
//     end (without loop) goes back to the start for the next Play.
//   - The sound row plays along (step 29b): scheduled on the audio clock when Play is pressed,
//     again from the start each time a loop comes round, and stopped on pause.
//   - Skipped pictures (Frame.skipped) are left out: the clock runs over what plays (playSpans),
//     the playhead jumps over the cut time, and the sounds are scheduled the way the video mixes
//     them (soundsInPlay): cut where a skipped picture starts, going on after it from part-way.
// Enter plays and pauses, unless a button, link or text field has the keyboard. Not in the capture
// view (`enterPlays` false): there Enter is a phone remote's button, and takes a picture.
export function usePlayback(enterPlays = true) {
  const isPlaying = useEditor((state) => state.isPlaying);
  const loop = useEditor((state) => state.loop);
  const fps = useEditor((state) => state.project?.fps ?? 8);

  useEffect(() => {
    if (!isPlaying) return;
    const state = editorStore.getState();
    const frames = orderedFrames(state);
    const order = frames.map((frame) => frame.id);
    const starts = frameStarts(frames);
    const total = totalTicks(frames);
    const spans = playSpans(frames);
    const playing = playLength(spans);
    if (playing === 0) { state.pause(); return; }   // every picture skipped: nothing to play
    const selected = inOrder(order, state.selection)[0];
    const asked = selected ? starts[order.indexOf(selected)] : state.playhead < total ? state.playhead : 0;
    const fromPlay = playTickAt(spans, asked) < playing ? playTickAt(spans, asked) : 0;   // a skipped picture: from the next that plays
    const from = timelineTick(spans, fromPlay);
    const clock = startClock(performance.now(), fromPlay, fps, playing, loop);
    let ended = false;
    let request = 0;
    const clips = soundsOf(state.project);
    const sounds = (playTick: number) => playSounds(soundsInPlay(clips, spansFrom(spans, playTick), fps, (clip) => soundSeconds(clip.sound)), (playing - playTick) / fps);   // music fades out at the end
    let stopSounds = sounds(fromPlay);
    let last = fromPlay;

    const preload = (index: number) => {
      for (let i = 0; i < PRELOAD; i++) {
        const frame = frames[(index + i) % frames.length];
        if (frame && !bitmaps.has(frame.imageId)) void bitmaps.load(frame.imageId);
      }
    };

    const step = (now: number) => {
      const reading = readClock(clock, now);
      const tick = timelineTick(spans, reading.tick);
      if (reading.tick < last) { stopSounds(); stopSounds = sounds(0); }   // a loop came round
      last = reading.tick;
      if (tick !== editorStore.getState().playhead) editorStore.getState().seek(tick);
      preload(frameIndexAt(frames, tick));
      if (reading.ended) { ended = true; editorStore.getState().pause(); return; }
      request = requestAnimationFrame(step);
    };
    preload(frameIndexAt(frames, from));
    editorStore.getState().seek(from);
    request = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(request);
      stopSounds();
      const now = editorStore.getState();
      if (now.project?.id !== state.project?.id) return;   // left the project
      if (ended) {
        now.clearSelection();   // the stage shows the last picture; the next Play starts over
        now.seek(0);
        return;
      }
      const frame = frames[frameIndexAt(frames, now.playhead)];
      if (frame && frame.id in now.frames) now.select([frame.id]);
    };
  }, [isPlaying, loop, fps]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!enterPlays || event.key !== "Enter" || event.repeat || ownsKey(event.target)) return;
      event.preventDefault();
      togglePlay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enterPlays]);
}

export function togglePlay(): void {
  const state = editorStore.getState();
  if (state.isPlaying) state.pause(); else state.play();
}
