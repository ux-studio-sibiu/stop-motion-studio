"use client";

import Link from "next/link";
import { Archive, ChevronLeft, Film, Layers, Maximize, Minimize, Settings, SwitchCamera, X } from "lucide-react";
import { useEffect, useState } from "react";
import { exportArchive } from "@/adapters/archive/projectArchive";
import { shareOrDownload } from "@/adapters/share/share";
import { appRepository } from "@/adapters/storage/appRepository";
import { useVideoFormat, videoRecipe } from "@/features/video-export/videoRecipe";
import { editorStore, useEditor } from "@/store/useEditor";
import { download, useExport, type ExportNote } from "@/studio/useExport";
import { useDropdown } from "@/studio/useDropdown";
import type { FullScreen } from "./useFullScreen";

// The capture view's options (step 34), under a cog at the top left, so the screen keeps only the
// big button and Play: back to all the projects (a swipe to the right does it too), full screen, see-through, switch camera, and Share: the animation
// as a video, to watch or send on, or as a backup (.zip), to go on working on it on the desktop
// (Open .zip project there). Shared through the device's share sheet (AirDrop, Nearby Share, a chat
// app, email, Drive), or downloaded where it has none (adapters/share).
const browser = () => ({
  canShare: typeof navigator.canShare === "function" ? (data: ShareData) => navigator.canShare(data) : undefined,
  share: typeof navigator.share === "function" ? (data: ShareData) => navigator.share(data) : undefined,
  download,
});

async function hand(blob: Blob, name: string): Promise<ExportNote | null> {
  const how = await shareOrDownload(blob, name, browser());
  return how === "cancelled" ? null : { text: how === "shared" ? `Shared ${name}` : `Saved ${name}`, problem: false };
}


export function OptionsMenu({ fullScreen, canSwitchCamera, onSwitchCamera }: { fullScreen: FullScreen; canSwitchCamera: boolean; onSwitchCamera: () => void }) {
  const hasPictures = useEditor((state) => (state.project?.frameIds.length ?? 0) > 0);
  const seeThrough = useEditor((state) => state.onionSkin.on);
  const format = useVideoFormat();
  const video = useExport();
  const { open, toggle, ref } = useDropdown();
  const [backingUp, setBackingUp] = useState(false);
  const [note, setNote] = useState<ExportNote | null>(null);
  // What sharing the backup did goes by itself after a few seconds, as the video's note (useExport).
  useEffect(() => { if (!note) return; const timer = setTimeout(() => setNote(null), 8000); return () => clearTimeout(timer); }, [note]);
  const shownNote = video.note ?? note;
  const close = () => { if (open) toggle(); };

  // The video: made while the list stays open, its button filling with a green bar as on the
  // desktop's Save as MP4, a cross beside it to stop.
  const shareVideo = () => { if (format) void video.run({ ...videoRecipe(format), deliver: hand }); };
  const shareBackup = async () => {
    close();
    const project = editorStore.getState().project;
    if (!project) return;
    setBackingUp(true);
    setNote(null);
    try {
      const { blob, name } = await exportArchive(appRepository(), project.id);
      setNote(await hand(blob, name));
    } catch (error) {
      console.warn("Backup failed", error);
      setNote({ text: "The backup couldn't be made. Try again.", problem: true });
    } finally {
      setBackingUp(false);
    }
  };

  const busy = video.busy || backingUp;
  const kind = format?.extension === "mp4" ? "MP4" : "WebM";   // as the desktop's: Share as MP4, or WebM where the browser can't make MP4s
  const percent = Math.round((video.progress ?? 0) * 100);
  return (
    <div ref={ref} className="nsc-capture-options">
      <button type="button" className="icon-button" aria-label="Options" aria-expanded={open} aria-haspopup="true" onClick={toggle}><Settings size={24} /></button>
      {open && (
        <div className="options" role="group" aria-label="Options">
          {/* First, square icons in a row (their names in a tooltip and for screen readers). */}
          <div className="options-icons">
            <Link className="icon-button" href="/" aria-label="All projects" title="All projects"><ChevronLeft size={30} strokeWidth={3} /></Link>
            {fullScreen.supported && (
              <button type="button" className="icon-button" aria-label={fullScreen.on ? "Leave full screen" : "Full screen"} title={fullScreen.on ? "Leave full screen" : "Full screen"} onClick={() => { close(); fullScreen.toggle(); }}>
                {fullScreen.on ? <Minimize size={22} /> : <Maximize size={22} />}
              </button>
            )}
            <button type="button" className={`icon-button${seeThrough ? " is-on" : ""}`} aria-label="See-through" aria-pressed={seeThrough} title="See-through: the last picture through the camera" onClick={() => editorStore.getState().setOnionSkin({ on: !seeThrough })}>
              <Layers size={22} />
            </button>
            {canSwitchCamera && <button type="button" className="icon-button" aria-label="Switch camera" title="Switch camera" onClick={() => { close(); onSwitchCamera(); }}><SwitchCamera size={22} /></button>}
          </div>
          {format && (
            <div className="export-menu video-share">
              <button type="button" className="icon-button toggle" aria-label={video.busy ? `Sharing ${kind}, ${percent}%` : `Share as ${kind}`} title="Share the animation as a video, to watch or send on" disabled={!hasPictures || busy} aria-busy={video.busy} onClick={shareVideo}>
                <Film size={20} aria-hidden="true" />{video.busy ? `Making it… ${percent}%` : `Share as ${kind}`}
                {video.busy && <span className="progress" style={{ width: `${percent}%` }} aria-hidden="true" />}
              </button>
              {video.busy && <button type="button" className="icon-button more" aria-label="Stop making the video" title="Stop" onClick={video.stop}><X size={20} /></button>}
            </div>
          )}
          <button type="button" className="icon-button" disabled={!hasPictures || busy} onClick={() => void shareBackup()}><Archive size={20} aria-hidden="true" />Share to finish on a computer (.zip)</button>
          {!busy && shownNote && <p className={`menu-note${shownNote.problem ? " is-problem" : ""}`} role="status">{shownNote.text}</p>}
        </div>
      )}
      {!open && !busy && shownNote && <span className={`options-note${shownNote.problem ? " is-problem" : ""}`} role="status">{shownNote.text}</span>}
    </div>
  );
}
