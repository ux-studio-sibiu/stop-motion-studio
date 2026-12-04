"use client";

import { useEffect } from "react";

// In the root layout, on every page: a pinch never zooms, so the page always fits the screen.
// The viewport (layout.tsx) already says so, and Android keeps to it; Safari on an iPhone or iPad
// doesn't, so its pinch is stopped here: its own gesture events, and a move with two fingers or more.
// (A double tap: touch-action, globals.scss.)
export function NoZoom() {
  useEffect(() => {
    const stop = (event: Event) => event.preventDefault();
    const pinch = (event: TouchEvent) => { if (event.touches.length > 1) event.preventDefault(); };
    const gestures = ["gesturestart", "gesturechange", "gestureend"];
    for (const name of gestures) document.addEventListener(name, stop, { passive: false });
    document.addEventListener("touchmove", pinch, { passive: false });
    return () => {
      for (const name of gestures) document.removeEventListener(name, stop);
      document.removeEventListener("touchmove", pinch);
    };
  }, []);
  return null;
}
