"use client";

import { useMemo, type CSSProperties } from "react";
import { DEFAULT_HEIGHT, DEFAULT_WIDTH, shapeTerms } from "@/core/model";
import { useEditor } from "@/store/useEditor";

// The open animation's size in project px (the default, 1280 x 720, while none is open), the one
// place components read it from: an animation may be wide or upright (step 34), so nothing assumes 16:9.
export function useProjectSize(): { width: number; height: number } {
  const width = useEditor((state) => state.project?.width ?? DEFAULT_WIDTH);
  const height = useEditor((state) => state.project?.height ?? DEFAULT_HEIGHT);
  return useMemo(() => ({ width, height }), [width, height]);
}

// Its shape as a CSS aspect-ratio, for the thumbnails (--thumb-ratio): "1280 / 720", "720 / 1280".
export function useThumbRatio(): string {
  const { width, height } = useProjectSize();
  return `${width} / ${height}`;
}

// Its shape for the stage's CSS (the stage mixin in _pieces.scss): --shape-w and --shape-h, two
// small numbers (16 and 9 wide, 9 and 16 upright), set on the stage, so its frame is the
// animation's shape in whole pixels.
export function useStageShape(): CSSProperties {
  const size = useProjectSize();
  const terms = shapeTerms(size);
  return { "--shape-w": terms.width, "--shape-h": terms.height } as CSSProperties;
}
