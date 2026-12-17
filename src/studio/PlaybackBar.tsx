"use client";

import { ChevronDown, Pause, Play } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { FPS_OPTIONS, safeZoneOf } from "@/core/model";
import { zoneRect } from "@/core/render";
import { editorStore, useEditor } from "@/store/useEditor";
import { useDropdown } from "./useDropdown";
import { togglePlay } from "./usePlayback";
import { useProjectSize } from "@/studio/useProjectSize";

// The big Play / Pause button, with its options in a dropdown beside it: how fast, loop, and the
// video's size (what's inside the safe zone, whose lines are moved on the stage with Shift). Then
// whatever the studio puts beside it (`children`: the see-through button). The speed is saved with
// the animation (an undoable change); the loop is how you watch it, so it isn't.
export function PlaybackBar({ onSpeed, children }: { onSpeed: (from: number, to: number) => void; children?: ReactNode }) {
  const isPlaying = useEditor((state) => state.isPlaying);
  const loop = useEditor((state) => state.loop);
  const fps = useEditor((state) => state.project?.fps ?? 8);
  const { open, toggle, ref } = useDropdown();

  return (
    <PlaybackView isPlaying={isPlaying} loop={loop} fps={fps} videoSize={<VideoSize />} open={open} menuRef={ref} onPlay={togglePlay} onToggle={toggle} onSpeed={(to) => onSpeed(fps, to)} onLoop={(on) => editorStore.getState().setLoop(on)}>
      {children}
    </PlaybackView>
  );
}

// The bar as it looks, with no store of its own: the design page shows it too.
export function PlaybackView({ isPlaying, loop, fps, videoSize, open, menuRef, onPlay, onToggle, onSpeed, onLoop, children }: { isPlaying: boolean; loop: boolean; fps: number; videoSize?: ReactNode; open: boolean; menuRef?: Ref<HTMLDivElement>; onPlay: () => void; onToggle: () => void; onSpeed: (to: number) => void; onLoop: (on: boolean) => void; children?: ReactNode }) {
  const speedIndex = nearestOption(fps);

  // Green to play; red, the whole group, while playing (the stop look, with the pause icon). Never
  // greyed out: with no pictures yet, pressing it does nothing (the store's play()).
  const fill = isPlaying ? "is-primary" : "is-go";
  return (
    <footer className="playback-bar">
      <div ref={menuRef} className="nsc-playback-options option-menu">
        <button type="button" className={`icon-button toggle play ${fill}`} aria-label={isPlaying ? "Pause" : "Play"} title={`${isPlaying ? "Pause" : "Play"} (Enter)`} onClick={onPlay}>
          {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}   {/* filled: solid shapes, like a player's */}
          {/* Both words in one spot, only one visible: the button keeps the width of the longer one. */}
          <span className="play-label" aria-hidden="true">
            <span className={isPlaying ? "is-hidden" : undefined}>Play</span>
            <span className={isPlaying ? undefined : "is-hidden"}>Pause</span>
          </span>
        </button>
        <button type="button" className={`icon-button more ${fill}`} aria-label="Playback options" aria-expanded={open} aria-haspopup="true" title={`${FPS_OPTIONS[speedIndex]} pictures per second${loop ? ", loops" : ""}`} onClick={onToggle}><ChevronDown size={20} /></button>

        {open && (
          <div className="options" role="group" aria-label="Playback options">
            <label className="option">
              <span>Speed</span>
              <span className="range-ends">
                <span aria-hidden="true">Slow</span>
                <input type="range" min={0} max={FPS_OPTIONS.length - 1} step={1} value={speedIndex} aria-label="Speed" aria-valuetext={`${FPS_OPTIONS[speedIndex]} pictures per second`} onChange={(event) => onSpeed(FPS_OPTIONS[Number(event.target.value)])} />
                <span aria-hidden="true">Fast</span>
              </span>
            </label>
            <label className="option is-check">
              <input type="checkbox" checked={loop} onChange={(event) => onLoop(event.target.checked)} />
              <span>Loop</span>
            </label>
            {videoSize}
          </div>
        )}
      </div>
      {children}
    </footer>
  );
}

// The speed control's position for a speed that may not be one of the options (an old project).
function nearestOption(fps: number): number {
  let best = 0;
  FPS_OPTIONS.forEach((option, i) => { if (Math.abs(option - fps) < Math.abs(FPS_OPTIONS[best] - fps)) best = i; });
  return best;
}

// The video's size: what's inside the safe zone's four lines, as it is while one is dragged too, and
// how to move them (on the stage, with Shift).
function VideoSize() {
  const project = useEditor((state) => state.project);
  const preview = useEditor((state) => state.safeZonePreview);
  const size = useProjectSize();
  const inside = zoneRect(size, preview ?? safeZoneOf(project ?? size));
  return <VideoSizeLine width={inside.width} height={inside.height} />;
}

export function VideoSizeLine({ width, height }: { width: number; height: number }) {
  return (
    <div className="option video-size">
      <span>Video size: <strong>{width} × {height}</strong></span>
    </div>
  );
}
