import { activeOverlays, frameIndexAt, frameStarts, overlayEnd, playSpans, type Frame, type Overlay } from "../model";

// What every export draws (GIF, step 25; video, step 26): the animation cut where what's on
// screen changes, and only there: a new picture, or an overlay starting or ending. A picture held
// for 4 ticks with nothing changing is one stretch, 4 ticks long, so it's drawn and stored once.
// Skipped pictures (Frame.skipped) are left out, as Play leaves them out: their time is cut, so
// `at`, where a stretch goes in the file, runs on without it.
export type Segment = { tick: number; ticks: number; at: number };   // from `tick` on the timeline, for `ticks` ticks, at `at` ticks into the file

export function exportSegments(frames: readonly Pick<Frame, "hold" | "skipped">[], overlays: readonly Pick<Overlay, "id" | "start" | "length">[]): Segment[] {
  // Where the screen may change, worked out once: each picture's start, each overlay's start and end.
  const cuts = new Set<number>(frameStarts(frames));
  for (const overlay of overlays) {
    cuts.add(overlay.start);
    cuts.add(overlayEnd(overlay));
  }
  const sorted = [...cuts].sort((a, b) => a - b);
  // What's on screen at a tick: its picture and the overlays showing then.
  const shown = (tick: number) => `${frameIndexAt(frames, tick)}|${activeOverlays(overlays as Overlay[], tick).map((overlay) => overlay.id).join(",")}`;

  const segments: Segment[] = [];
  let at = 0;
  let next = 0;   // the first cut not before this span (spans and cuts both run in order)
  for (const span of playSpans(frames)) {
    while (next < sorted.length && sorted[next] < span.start) next++;
    const starts = [span.start];
    for (let i = next; i < sorted.length && sorted[i] < span.end; i++) if (sorted[i] > span.start) starts.push(sorted[i]);
    const kept = starts.filter((tick, index) => index === 0 || shown(tick) !== shown(starts[index - 1]));
    for (const [index, tick] of kept.entries()) {
      const ticks = (kept[index + 1] ?? span.end) - tick;
      segments.push({ tick, ticks, at });
      at += ticks;
    }
  }
  return segments;
}

// The file's name: the animation's name, without characters file systems refuse.
export function exportFileName(name: string, extension: string): string {
  const clean = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
  return `${clean || "animation"}.${extension}`;
}

// File names made unique, for files side by side in one folder or .zip (the backup of all
// animations): the second "Dino.zip" becomes "Dino (2).zip", and so on, ignoring case (Windows
// and macOS do). Order kept.
export function uniqueFileNames(names: readonly string[]): string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    let candidate = name;
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${base} (${n})${extension}`;
    taken.add(candidate.toLowerCase());
    return candidate;
  });
}
