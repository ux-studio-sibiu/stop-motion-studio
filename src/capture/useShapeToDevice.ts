"use client";

import { useEffect, useSyncExternalStore } from "react";
import { appRepository } from "@/adapters/storage/appRepository";
import { shapeFor } from "@/core/model";
import { useEditor } from "@/store/useEditor";

const UPRIGHT = "(orientation: portrait)";
const subscribe = (change: () => void) => {
  const query = matchMedia(UPRIGHT);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

// Whether the device is held upright (taller than wide).
export const useUpright = (): boolean => useSyncExternalStore(subscribe, () => matchMedia(UPRIGHT).matches, () => false);

// An animation with no pictures yet takes the shape of the device as it's held: upright (720 x 1280)
// with a phone held upright, so the camera and its pictures fill the screen; wide otherwise.
// Turning the device turns it, until the first picture; from then on it keeps its shape.
export function useShapeToDevice(): void {
  const upright = useUpright();
  const project = useEditor((state) => state.project);
  const empty = project !== null && project.frameIds.length === 0;

  useEffect(() => {
    if (!project || !empty) return;
    const shape = shapeFor(project, upright);
    if (shape.width === project.width && shape.height === project.height) return;
    void appRepository().updateProject(project.id, shape).catch((error) => console.warn("Couldn't turn the animation", error));   // storage reports it back (useProject)
  }, [project, empty, upright]);
}
