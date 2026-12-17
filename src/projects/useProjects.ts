"use client";

import { useEffect, useState } from "react";
import { createImageCache } from "@/adapters/images/imageCache";
import { appRepository } from "@/adapters/storage/appRepository";
import { discardEmptyProjects } from "@/adapters/storage/projectSession";
import { forgetAnimation } from "@/studio/remembered";
import type { Project } from "@/core/model";
import { renderCover, thumbCover } from "./cover";

// The cards' covers: drawn ones keyed by animation and version ("id:updatedAt"), thumbnails by
// image id. Kept for the whole visit, so coming back to the page shows them straight away (only
// an animation that changed is drawn again); an old version's cover is let go.
export const covers = createImageCache();
const coverKeys = new Map<string, string>();   // each animation's drawn cover now, by animation id

// sizeOf: bytes each animation's pictures take (step 21), so a child can see what to delete; null
// until they're added up. coverOf: an animation not in it has its cover still on the way; undefined,
// it has none.
export type ProjectList = { projects: Project[]; coverOf: Readonly<Record<string, string | undefined>>; sizeOf: Readonly<Record<string, number>> | null };

// Every saved project, newest first, kept up to date (a capture in another tab moves its
// project to the top). Null until the first answer. The list comes as soon as the project records
// are read, which is quick; their covers and sizes, which mean reading pictures, fill in after.
// Animations without pictures are thrown away (discardEmptyProjects: a New that never took a
// picture), and left out until that's done, so they never show up as cards.
export function useProjects(): ProjectList | null {
  const [list, setList] = useState<ProjectList | null>(null);

  useEffect(() => {
    const repository = appRepository();
    const wanted = new Map<string, string>();   // each animation's newest version, by animation id
    let all: Project[] | null = null;
    let cleared = false;   // the empty ones have been thrown away
    let latestSizes = 0;
    let stopped = false;

    // A cover that's ready, kept and shown, unless the animation has changed since it was asked for.
    const keep = (id: string, version: string, cacheKey: string | undefined, blob?: Blob) => {
      if (wanted.get(id) !== version) return;
      const before = coverKeys.get(id);
      if (cacheKey && blob) {
        coverKeys.set(id, cacheKey);
        covers.put(cacheKey, blob);
      }
      if (!stopped) setList((now) => now && { ...now, coverOf: { ...now.coverOf, [id]: cacheKey } });
      // The animation changed: its old cover goes, once the new one is on screen.
      if (before && blob && before !== cacheKey) setTimeout(() => covers.delete(before), 1000);
    };

    // Each cover drawn sharp from the first picture (renderCover), once per version of the
    // animation (its id and when it last changed); the small thumbnail, cut the same way, if that fails.
    const draw = async (project: Project, key: string) => {
      const drawn = await renderCover(project).catch((error) => { console.warn("Couldn't draw a cover", error); return null; });
      if (drawn) return keep(project.id, key, key, drawn);
      const thumb = await repository.getCover(project.id);
      if (!thumb) return keep(project.id, key, undefined);
      keep(project.id, key, `${key}:thumb`, await thumbCover(project, thumb.blob));
    };

    const show = () => {
      if (!all || stopped) return;
      const projects = cleared ? all : all.filter((project) => project.frameIds.length > 0);
      const coverOf: Record<string, string | undefined> = {};
      for (const project of projects) {
        const key = `${project.id}:${project.updatedAt}`;
        const asked = wanted.get(project.id) === key;
        wanted.set(project.id, key);
        if (covers.get(key)) { coverOf[project.id] = key; continue; }
        const before = coverKeys.get(project.id);   // the older version's, while the new one is drawn
        if (before && covers.get(before)) coverOf[project.id] = before;
        if (!asked) void draw(project, key).catch((error) => { console.warn("Couldn't draw a cover", error); keep(project.id, key, undefined); });
      }
      setList((now) => ({ projects, coverOf: { ...now?.coverOf, ...coverOf }, sizeOf: now?.sizeOf ?? null }));
    };

    const stop = repository.watchProjects((projects) => {
      all = projects;
      show();
      const mine = ++latestSizes;
      void repository.projectSizes().then((sizeOf) => {
        if (mine === latestSizes && !stopped) setList((now) => now && { ...now, sizeOf });
      }, (error) => console.warn("Couldn't add up the sizes", error));
    }, (error) => console.error("Couldn't read the projects", error));

    void discardEmptyProjects(repository)
      .then((ids) => ids.forEach(forgetAnimation), (error) => console.warn("Couldn't clear empty animations", error))
      .then(() => { cleared = true; show(); });

    return () => { stopped = true; stop(); };   // the covers stay, for the next visit (coming back from the studio)
  }, []);

  return list;
}
