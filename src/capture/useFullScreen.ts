"use client";

import { useSyncExternalStore } from "react";

// Full screen for the whole page, where the browser can (Android, iPad; an iPhone can't: added to
// the Home Screen, the studio opens without the browser's bars instead).
type FullScreenDocument = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FullScreenElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
const subscribeFullScreen = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("webkitfullscreenchange", onChange);
  return () => { document.removeEventListener("fullscreenchange", onChange); document.removeEventListener("webkitfullscreenchange", onChange); };
};
export function useFullScreen(): FullScreen {
  const doc = typeof document === "undefined" ? null : (document as FullScreenDocument);
  const on = useSyncExternalStore(subscribeFullScreen, () => Boolean(doc && (doc.fullscreenElement ?? doc.webkitFullscreenElement)), () => false);
  const supported = useSyncExternalStore(subscribeFullScreen, () => Boolean(doc && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled)), () => false);
  const toggle = () => {
    if (!doc) return;
    if (doc.fullscreenElement ?? doc.webkitFullscreenElement) void (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
    else {
      const root = document.documentElement as FullScreenElement;
      void (root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.())?.catch(() => {});
    }
  };
  return { on, supported, toggle };
}

export type FullScreen = { supported: boolean; on: boolean; toggle: () => void };
