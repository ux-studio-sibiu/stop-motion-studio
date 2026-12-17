"use client";

import { useSyncExternalStore } from "react";
import { importArchives } from "@/adapters/archive/projectArchive";
import { decodePicture } from "@/adapters/images/thumbnail";
import { forgetEverything } from "@/adapters/preferences/preferences";
import { appRepository } from "@/adapters/storage/appRepository";
import { remembered } from "@/studio/remembered";

// The demo animations: a few finished animations that come with the studio, so anyone opening it
// has something to play and to change. They're a backup of all animations (Settings' Download all
// animations), with lighter photos, at public/demos/demos.zip. Restored like any backup: ordinary
// animations of this browser, to open, change or delete.
//
// In the zip in reverse of how they show: the last restored is newest, so first in the list
// (Arlequin, Arlequin (beta), Names, Paper animation).
// Added once per browser, on the first visit to the home page (addDemosOnce), after the page is
// showing; deleted ones don't come back.
// Kept out of the offline worker's first download (core/offline/precache.ts): once added, they're
// in the browser's storage anyway.

const DEMOS = "/demos/demos.zip";
const LIST = "/demos/demos.json";   // each demo's name and picture count, in the order shown (scripts/build-demos.mjs)

// A demo on its way: what its placeholder card shows until it's saved.
export type ComingDemo = { file: string; name: string; pictures: number };

// The demos already saved in this browser, by their file name in the zip.
const done = () => remembered.demosRestored.read() ?? [];

// Adds the demos not in yet as new animations, each remembered as soon as it's saved, so an
// interrupted first visit (closed, reloaded) adds the rest next time and none twice. Throws if the
// file can't be fetched (offline) or isn't a backup.
async function addDemos(): Promise<void> {
  const response = await fetch(DEMOS);
  if (!response.ok) throw new Error(`${DEMOS}: ${response.status}`);
  await importArchives(appRepository(), await response.blob(), {
    decode: decodePicture,
    skip: (file) => done().includes(file),
    onRestored: (file) => remembered.demosRestored.save([...done(), file]),
  });
}

// The demos still to come, from the small list: fetched alongside the zip, much the quicker of the
// two. Without it there are just no placeholders.
async function listComing(): Promise<void> {
  const response = await fetch(LIST);
  if (!response.ok) return;
  const list = (await response.json()) as ComingDemo[];
  if (adding) setComing(list.filter((demo) => !done().includes(demo.file)));
}

// Whether the demos are being added now, and which: the home page shows a placeholder card for each.
let adding = false;
const NONE: readonly ComingDemo[] = [];
let coming = NONE;
const listeners = new Set<() => void>();
function setAdding(now: boolean): void {
  adding = now;
  if (!now) coming = NONE;
  listeners.forEach((listener) => listener());
}
function setComing(list: readonly ComingDemo[]): void {
  coming = list;
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useAddingDemos = () => useSyncExternalStore(subscribe, () => adding, () => false);
export const useComingDemos = () => useSyncExternalStore(subscribe, () => coming, () => NONE);

// The first visit's demos: added unless this browser has had them all. Remembered as done only once
// they're in, so a first visit without the internet tries again next time. Two tabs opening at once
// add them once (a lock, where the browser has them).
let started = false;
export function addDemosOnce(): void {
  if (started || remembered.demosAdded.read()) return;
  started = true;
  setAdding(true);
  void listComing().catch(() => {});
  const add = async () => {
    if (remembered.demosAdded.read()) return;   // another tab, meanwhile
    await addDemos();
    remembered.demosAdded.save(true);
    remembered.demosRestored.save(null);
  };
  const locked = typeof navigator !== "undefined" && navigator.locks ? navigator.locks.request("stop-motion-studio:demos", add) : add();
  Promise.resolve(locked)
    .catch((error) => { started = false; console.warn("The demo animations couldn't be added", error); })
    .finally(() => setAdding(false));
}

// Settings' Clear browser storage: deletes every animation in this browser and everything the studio
// remembers here, then loads the page again, which adds the demo animations as on a first visit.
export async function startOver(): Promise<void> {
  await appRepository().deleteEverything();
  forgetEverything();
  window.location.reload();
}
