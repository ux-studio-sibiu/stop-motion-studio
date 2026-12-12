"use client";

import { Image as ImageIcon } from "lucide-react";
import { drawExportPicture, PICTURE_QUALITY, pictureFileName } from "@/core/export";
import { overlaysOf } from "@/core/model";
import { projectExportRect, type DrawableImage } from "@/core/render";
import { useEditor } from "@/store/useEditor";
import { bitmaps } from "@/studio/media";
import { useExport } from "@/studio/useExport";

// Export frame N as JPG, in the Save menu under Save as GIF: the selected picture (the first, in
// the timeline's order, when several are) as the video shows it: what's inside the safe zone at
// its full size, with the picture's position and look, its objects and drawing, and the overlays
// showing at that moment. N is its number on the timeline; nothing selected, no button to press.
export function PictureExportButton() {
  const number = useEditor((state) => {
    const order = state.project?.frameIds ?? [];
    const index = order.findIndex((id) => state.selection.includes(id));
    return index + 1;   // 0: none selected
  });
  const { run, busy, note } = useExport();

  const save = () => run({
    make: async ({ project, frames }) => {
      const index = number - 1;
      const frame = frames[index];
      if (!frame) throw new Error("No picture selected.");
      const image = await bitmaps.load(frame.imageId);
      const rect = projectExportRect(project);
      const out = new OffscreenCanvas(rect.width, rect.height).getContext("2d");
      const scene = { width: project.width, height: project.height, frames, overlays: overlaysOf(project) };
      if (!out || !drawExportPicture(out, scene, (id) => (id === frame.imageId ? (image as DrawableImage | undefined) : undefined), index, rect)) throw new Error("Canvas 2D isn't available.");
      return out.canvas.convertToBlob({ type: "image/jpeg", quality: PICTURE_QUALITY });
    },
    name: (project) => pictureFileName(project.name, number),
    failed: "The picture couldn't be saved. Try again.",
  });

  const label = number > 0 ? `Export frame ${number} as JPG` : "Export frame as JPG";
  return (
    <div className="nsc-picture-export export-menu option-menu">
      <button type="button" className="icon-button toggle" aria-label={label} title={number > 0 ? "Save the selected picture as a JPG, as the video shows it" : "Select a picture first"} disabled={number === 0 || busy} aria-busy={busy} onClick={() => void save()}>
        <ImageIcon size={24} />
        <span className="desktop-only">{label}</span>
      </button>
      {note && <p className={`export-note${note.problem ? " is-problem" : ""}`} role="status">{note.text}</p>}
    </div>
  );
}
