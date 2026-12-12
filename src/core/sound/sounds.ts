// The studio's own sounds, as notes for a tiny synthesiser (no sound files): the splat when a
// picture is taken (step 29), and the starter sound effects (library.ts, step 29b).
//   frequency  Hz at the start; `to` glides to another (a boing, a slide whistle)
//   wave       an oscillator's shape, or "noise" (a whoosh, a drum)
//   start, duration in seconds; volume 0-1

export type Note = { frequency: number; to?: number; start: number; duration: number; wave: "sine" | "square" | "triangle" | "sawtooth" | "noise"; volume: number };

// The sound of a picture being taken: a soft splat (the sound library's Splat), a burst of noise
// and a low note dropping, as if the picture landed on the table.
export const SHUTTER: readonly Note[] = [
  { frequency: 120, start: 0, duration: 0.25, wave: "noise", volume: 0.45 },
  { frequency: 140, to: 60, start: 0, duration: 0.15, wave: "triangle", volume: 0.3 },
];

// When the notes end, in seconds from their start.
export const notesLength = (notes: readonly Note[]): number => Math.max(0, ...notes.map((note) => note.start + note.duration));
