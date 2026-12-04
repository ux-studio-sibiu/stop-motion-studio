"use client";

import { useEffect, useSyncExternalStore } from "react";
import { appRepository } from "@/adapters/storage/appRepository";
import { ownSounds, setOwnSounds, type SoundEntry } from "@/core/sound";

// The open animation's own recordings (step 33), kept in the sound library (core/sound:
// setOwnSounds) so the sound row, playback and the video find them like any sound; and as an
// external store, so what shows them (the Sounds tab, the sound row) redraws when they change.

const listeners = new Set<() => void>();
let loadedFor: string | null = null;

// Reads the animation's recordings from storage into the library; again after one is added.
export async function loadOwnSounds(projectId: string): Promise<void> {
  loadedFor = projectId;
  const recordings = await appRepository().listRecordings(projectId);
  if (loadedFor !== projectId) return;   // another animation opened meanwhile
  setOwnSounds(recordings);
  listeners.forEach((listener) => listener());
}

// In the studio: the open animation's recordings, loaded when it opens, none once it closes.
export function useOwnSoundsOf(projectId: string | null): void {
  useEffect(() => {
    if (!projectId) return;
    void loadOwnSounds(projectId);
    return () => {
      loadedFor = null;
      setOwnSounds([]);
      listeners.forEach((listener) => listener());
    };
  }, [projectId]);
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const NONE: readonly SoundEntry[] = [];
// The recordings, redrawing whatever uses them when they change.
export const useOwnSounds = (): readonly SoundEntry[] => useSyncExternalStore(subscribe, ownSounds, () => NONE);
