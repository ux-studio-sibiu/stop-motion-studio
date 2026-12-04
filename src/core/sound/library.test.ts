import { describe, expect, it } from "vitest";
import { BACKGROUND_MUSIC, MADE_SOUNDS, RECORDED_SOUNDS, SOUND_CATEGORIES, SOUND_LIBRARY, isOwnSound, nextRecordingName, notesLength, ownSoundId, ownSounds, setOwnSounds, soundById, soundSeconds, startingVolume } from ".";
import { VOLUMES } from "@/core/model";

describe("the sound library", () => {
  it("has background music: tunes of up to a minute, each its own file, starting quieter than the sound effects", () => {
    expect(BACKGROUND_MUSIC.length).toBeGreaterThanOrEqual(10);
    expect(new Set(BACKGROUND_MUSIC.map((track) => track.file)).size).toBe(BACKGROUND_MUSIC.length);
    for (const track of BACKGROUND_MUSIC) {
      expect(track.category, track.id).toBe("Background");
      expect(track.file, track.id).toMatch(/^music-[a-z0-9-]+\.mp3$/);
      expect(track.seconds, track.id).toBeGreaterThan(25);
      expect(track.seconds, track.id).toBeLessThanOrEqual(60);
      expect(VOLUMES as readonly number[], track.id).toContain(track.volume);
      expect(startingVolume(track.id), track.id).toBeLessThan(1);
    }
    expect(startingVolume("cartoon/boing")).toBe(1);   // a sound effect: normal
  });

  it("has unique ids named after their category, unique names, and every category has sounds", () => {
    const ids = SOUND_LIBRARY.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = SOUND_LIBRARY.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);   // a child can tell them apart in the tab
    for (const entry of SOUND_LIBRARY) expect(entry.id.startsWith(`${entry.category.toLowerCase()}/`)).toBe(true);
    for (const category of SOUND_CATEGORIES) expect(SOUND_LIBRARY.some((entry) => entry.category === category), category).toBe(true);
  });

  it("has short, audible made sounds that are never loud", () => {
    for (const entry of MADE_SOUNDS) {
      if (!("notes" in entry)) throw new Error(`${entry.id} has no notes`);
      expect(notesLength(entry.notes), entry.id).toBeGreaterThan(0);
      expect(notesLength(entry.notes), entry.id).toBeLessThanOrEqual(1.5);
      for (const note of entry.notes) {
        expect(note.volume, entry.id).toBeGreaterThan(0);
        expect(note.volume, entry.id).toBeLessThanOrEqual(0.5);
        expect(note.frequency, entry.id).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it("has recorded sounds of at most 25 s, each its own file", () => {
    expect(RECORDED_SOUNDS.length).toBeGreaterThanOrEqual(50);
    const files = RECORDED_SOUNDS.map((entry) => entry.file);
    expect(new Set(files).size).toBe(files.length);
    for (const entry of RECORDED_SOUNDS) {
      expect(entry.file, entry.id).toMatch(/^bsb-\d+\.ogg$/);
      expect(entry.seconds, entry.id).toBeGreaterThan(0);
      expect(entry.seconds, entry.id).toBeLessThanOrEqual(25);
    }
  });

  it("finds a sound by id and knows how long it lasts; an unknown one lasts a second", () => {
    expect(soundById("cartoon/boing")?.name).toBe("Boing");
    expect(soundById("nope")).toBeUndefined();
    expect(soundSeconds("cartoon/boing")).toBeCloseTo(0.7);
    expect(soundSeconds("animals/cat-meow")).toBeCloseTo(2.37);   // a recorded one: its file's length
    expect(soundSeconds("from/a-newer-studio")).toBe(1);
  });
});

describe("the open animation's own recordings", () => {
  const recording = { id: "r1", name: "My sound 1", seconds: 2.5, blob: new Blob(["audio"]) };

  it("are found like library sounds, with their name and length, until another animation's are set", () => {
    setOwnSounds([recording]);
    expect(soundById(ownSoundId("r1"))).toMatchObject({ name: "My sound 1", category: "Mine" });
    expect(soundSeconds(ownSoundId("r1"))).toBe(2.5);
    expect(ownSounds().map((entry) => entry.id)).toEqual(["mine/r1"]);
    expect(isOwnSound("mine/r1")).toBe(true);
    expect(isOwnSound("cartoon/boing")).toBe(false);
    setOwnSounds([]);
    expect(soundById("mine/r1")).toBeUndefined();
    expect(soundSeconds("mine/r1")).toBe(1);   // unknown: a second, as for a sound from a newer studio
  });

  it("are named one after the highest number taken", () => {
    expect(nextRecordingName([])).toBe("My sound 1");
    expect(nextRecordingName(["My sound 1", "My sound 3", "Lion"])).toBe("My sound 4");
  });
});
