"use client";

import { Film, X } from "lucide-react";
import { useEditor } from "@/store/useEditor";
import { useExport } from "@/studio/useExport";
import { useVideoFormat, videoRecipe } from "./videoRecipe";

// Save as MP4 (step 26), in the Save menu above Save as GIF: an MP4 (H.264), or a WebM (VP9)
// where the browser can't make MP4s, of what's inside the dotted line at its full size, every
// picture as long as it's held. While it's made the button shows how far it got, and a cross
// stops it (useExport). Where the browser can make neither, there's no button at all. The sound
// row is mixed in (AAC in an MP4, Opus in a WebM) where the browser can encode it.
export function VideoExportButton() {
  const hasPictures = useEditor((state) => (state.project?.frameIds.length ?? 0) > 0);
  const format = useVideoFormat();   // null: not known yet, or none
  const { run, progress, busy, note, stop } = useExport();

  if (!format) return null;
  const kind = format.extension === "mp4" ? "MP4" : "WebM";   // the button says which: Save as MP4, or Save as WebM where the browser can't make MP4s

  const save = () => run(videoRecipe(format));

  const percent = Math.round((progress ?? 0) * 100);
  return (
    <div className="nsc-video-export export-menu option-menu">
      <button type="button" className="icon-button toggle" aria-label={busy ? `Saving ${kind}, ${percent}%` : `Save as ${kind}`} title={hasPictures ? `Save the animation as a video (${format.extension.toUpperCase()})` : "Take a picture first"} disabled={!hasPictures || busy} aria-busy={busy} onClick={() => void save()}>
        <Film size={24} />
        <span className="desktop-only">{busy ? `Saving ${percent}%` : `Save as ${kind}`}</span>
        {busy && <span className="progress" style={{ width: `${percent}%` }} aria-hidden="true" />}
      </button>
      {busy && <button type="button" className="icon-button more" aria-label="Stop saving" title="Stop saving" onClick={stop}><X size={20} /></button>}
      {note && <p className={`export-note${note.problem ? " is-problem" : ""}`} role="status">{note.text}</p>}
    </div>
  );
}
