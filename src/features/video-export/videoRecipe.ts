"use client";

import { useEffect, useState } from "react";
import { exportVideo, videoFormat, type VideoFormat } from "@/adapters/export/videoExport";
import { mixSounds } from "@/adapters/sound/sound";
import { exportFileName, videoFrames } from "@/core/export";
import { playSpans, soundsOf } from "@/core/model";
import { projectExportRect } from "@/core/render";
import { useEditor } from "@/store/useEditor";
import { bitmaps } from "@/studio/media";
import type { ExportRecipe } from "@/studio/useExport";

// Making the animation's video (step 26), shared by the desktop's Save as MP4 and the capture
// view's Share video (step 34).

// What this browser can encode at the open animation's size (WebCodecs is asked; it can depend on
// the size); null until it's known, or when it can make no video at all.
export function useVideoFormat(): VideoFormat | null {
  // The video's size: what's inside the safe zone (any size and shape), asked again when it changes.
  const width = useEditor((state) => (state.project ? projectExportRect(state.project).width : 1208));
  const height = useEditor((state) => (state.project ? projectExportRect(state.project).height : 680));
  const [format, setFormat] = useState<VideoFormat | null>(null);
  useEffect(() => {
    let current = true;
    void videoFormat({ width, height }).then((found) => { if (current) setFormat(found); });
    return () => { current = false; };
  }, [width, height]);
  return format;
}

// The video of what's inside the dotted line at its full size, every picture as long as it's held,
// with the sound row mixed in (AAC in an MP4, Opus in a WebM) where the browser can encode it.
export function videoRecipe(format: VideoFormat): Omit<ExportRecipe, "deliver"> {
  return {
    make: async ({ project, frames, signal, onProgress }) => {
      const overlays = project.overlays ?? [];
      const audio = await mixSounds(soundsOf(project), project.fps, playSpans(frames));   // the sound row (step 29b), skipped pictures' time cut as in the pictures
      return exportVideo({
        scene: { width: project.width, height: project.height, frames, overlays },
        rect: projectExportRect(project),
        frames: videoFrames(frames, overlays, project.fps),
        format,
        loadImage: (imageId) => bitmaps.load(imageId),
        audio,
        onProgress,
        signal,
      });
    },
    name: (project) => exportFileName(project.name, format.extension),
    failed: "The video couldn't be made. Try again.",
  };
}
