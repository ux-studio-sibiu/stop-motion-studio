"use client";

import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

// A swipe to the right with a finger (or a pen) slides the whole screen away, back to the projects:
// the screen follows the finger in jumps of STEP_PX (stop motion: no gliding), uncovering the
// projects page's graph paper. Let go past the line (SWIPE_PX or a quarter of the width, whichever
// is more, and mostly sideways) and it goes off in OUT_JUMPS jumps, then the projects page opens;
// before it, it jumps back. Pointer handlers to spread on the element it starts on; the screen is
// moved by a transform set on it directly (nothing redraws while it follows).
const SWIPE_PX = 90;
const STEP_PX = 40;
const OUT_JUMPS = 3;
const JUMP_MS = 70;
export function useSwipeBack(screen: RefObject<HTMLDivElement | null>, onSwipe: () => void) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const slide = (px: number) => { if (px > 0) screen.current?.style.setProperty("transform", `translateX(${px}px)`); else screen.current?.style.removeProperty("transform"); };
  const stepped = (dx: number) => Math.max(0, Math.floor(dx / STEP_PX) * STEP_PX);
  return {
    onPointerDown: (event: ReactPointerEvent) => { if (event.pointerType !== "mouse") start.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; },
    onPointerMove: (event: ReactPointerEvent) => {
      const from = start.current;
      if (!from || from.id !== event.pointerId) return;
      const dx = event.clientX - from.x;
      slide(Math.abs(event.clientY - from.y) < Math.max(dx, STEP_PX) ? stepped(dx) : 0);   // mostly up or down: not a swipe
    },
    onPointerUp: (event: ReactPointerEvent) => {
      const from = start.current;
      start.current = null;
      if (!from || from.id !== event.pointerId) return;
      const dx = event.clientX - from.x;
      const dy = Math.abs(event.clientY - from.y);
      if (!(dx >= Math.max(SWIPE_PX, innerWidth / 4) && dy < dx / 2)) { slide(0); return; }   // not far enough: back in place
      // Off the screen in a few jumps, then the projects page.
      const at = stepped(dx);
      for (let jump = 1; jump <= OUT_JUMPS; jump++) setTimeout(() => slide(at + ((innerWidth - at) * jump) / OUT_JUMPS), jump * JUMP_MS);
      setTimeout(onSwipe, (OUT_JUMPS + 1) * JUMP_MS);
    },
    onPointerCancel: () => { start.current = null; slide(0); },
  };
}
