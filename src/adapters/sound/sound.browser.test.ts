import { describe, expect, it, vi } from "vitest";
import { SHUTTER, SOUND_LIBRARY, notesLength, ownSoundId, setOwnSounds, soundSeconds } from "@/core/sound";
import { createSoundClip } from "@/core/model";
import { mixSounds, playNotes, primeAudio, scheduleNotes, soundBuffer } from "@/adapters/sound/sound";

// The whole animation playing, `ticks` long (nothing skipped).
const whole = (ticks: number) => [{ start: 0, end: ticks }];

// The sounds, rendered offline in Chromium: they really make sound, stop when they should, and
// land at the right time in a video's mix.

const RATE = 22050;

const loudest = (samples: Float32Array, rate: number, from: number, to: number) => {
  let peak = 0;
  for (let i = Math.floor(from * rate); i < Math.min(samples.length, to * rate); i++) peak = Math.max(peak, Math.abs(samples[i]));
  return peak;
};

describe("sounds", () => {
  it("the shutter is heard, then silent once it ends", async () => {
    const audio = new OfflineAudioContext(1, RATE, RATE);   // one second
    scheduleNotes(audio, SHUTTER, 0);
    const samples = (await audio.startRendering()).getChannelData(0);
    const end = notesLength(SHUTTER);
    expect(loudest(samples, RATE, 0, end)).toBeGreaterThan(0.05);
    expect(loudest(samples, RATE, end + 0.02, 1)).toBe(0);
  });

  // Step 31: starting the audio the first time held up Play's first frames, even with no sounds.
  it("playing an empty sound row doesn't start the audio; a sound does", async () => {
    vi.resetModules();   // a fresh module: no audio started by the other tests
    const Real = window.AudioContext;
    let started = 0;
    window.AudioContext = class extends Real { constructor(options?: AudioContextOptions) { super(options); started++; } };
    try {
      const fresh = await import("@/adapters/sound/sound");
      fresh.playSounds([])();
      expect(started).toBe(0);
      fresh.playSounds([{ clip: createSoundClip("cartoon/pop", 0), delay: 0, offset: 0, duration: 0.2 }])();
      expect(started).toBe(1);
    } finally {
      window.AudioContext = Real;
    }
  });

  // The audio is made during the press (primeAudio), and the splat after the save plays on that same
  // audio: it never starts one of its own later, outside the press, which Safari would keep silent.
  it("getting the audio ready during a press is what the splat after the save plays on", () => {
    const Real = window.AudioContext;
    let started = 0;
    window.AudioContext = class extends Real { constructor(options?: AudioContextOptions) { super(options); started++; } };
    try {
      expect(() => primeAudio()).not.toThrow();
      const afterPress = started;   // 1, or 0 if an earlier test already started the audio
      expect(afterPress).toBeLessThanOrEqual(1);
      playNotes(SHUTTER);
      primeAudio();
      expect(started).toBe(afterPress);   // nothing new after the press
    } finally {
      window.AudioContext = Real;
    }
  });

  it("playing never throws, even before the page was pressed", () => {
    expect(() => playNotes(SHUTTER)).not.toThrow();
  });

  it("every library sound, made or recorded, loads as audio as long as it says, and is heard", async () => {
    for (const entry of SOUND_LIBRARY) {
      const buffer = await soundBuffer(entry.id);
      expect(buffer, entry.id).not.toBeNull();
      if ("file" in entry) expect(Math.abs(buffer!.duration - entry.seconds), entry.id).toBeLessThan(0.1);   // the length the timeline uses is the file's
      else expect(buffer!.duration, entry.id).toBeGreaterThanOrEqual(soundSeconds(entry.id));
      expect(loudest(buffer!.getChannelData(0), buffer!.sampleRate, 0, buffer!.duration), entry.id).toBeGreaterThan(0.02);
    }
    expect(await soundBuffer("from/a-newer-studio")).toBeNull();
  });

  // Step 33: a child's own recording, as the microphone gave it (here a WAV of a half-second tone).
  it("an animation's own recording plays and is mixed into the video like a library sound", async () => {
    const seconds = 0.5;
    const tone = new OfflineAudioContext(1, Math.round(seconds * RATE), RATE);
    const oscillator = tone.createOscillator();
    oscillator.connect(tone.destination);
    oscillator.start(0);
    const blob = wav(await tone.startRendering());
    setOwnSounds([{ id: "voice", name: "My sound 1", seconds, blob }]);
    try {
      const buffer = await soundBuffer(ownSoundId("voice"));
      expect(buffer!.duration).toBeCloseTo(seconds, 1);
      const mix = await mixSounds([createSoundClip(ownSoundId("voice"), 8)], 8, whole(16), RATE);   // at 1 s of 2
      const samples = mix!.getChannelData(0);
      expect(loudest(samples, RATE, 0, 0.98)).toBe(0);
      expect(loudest(samples, RATE, 1, 1.4)).toBeGreaterThan(0.2);
    } finally {
      setOwnSounds([]);
    }
  });

  it("mixes the sound row for a video: each sound at its time, at its volume, as long as the animation", async () => {
    // 8 fps, 16 ticks = 2 s. A pop at tick 8 (1 s); a loud one at tick 12 (1.5 s); one past the end.
    const pop = createSoundClip("cartoon/pop", 8);
    const loud = { ...createSoundClip("cartoon/pop", 12), volume: 1.5 };
    const late = createSoundClip("cartoon/pop", 20);
    const mix = await mixSounds([pop, loud, late], 8, whole(16), RATE);
    expect(mix).not.toBeNull();
    expect(mix!.duration).toBeCloseTo(2, 2);
    const samples = mix!.getChannelData(0);
    expect(loudest(samples, RATE, 0, 0.98)).toBe(0);              // silent until the first
    const first = loudest(samples, RATE, 1, 1.1);
    const second = loudest(samples, RATE, 1.5, 1.6);
    expect(first).toBeGreaterThan(0.05);
    expect(second).toBeGreaterThan(first * 1.3);                    // louder
    expect(await mixSounds([late], 8, whole(16), RATE)).toBeNull();         // nothing in the animation's time
  });

  it("fades out music still playing where the animation ends, instead of cutting it", async () => {
    // A 30 s tune in a 3 s animation (24 ticks at 8 per second): full until 2.5 s, then fading to nothing.
    const mix = await mixSounds([createSoundClip("background/ukulele", 0)], 8, whole(24), RATE);
    const samples = mix!.getChannelData(0);
    const steady = loudest(samples, RATE, 1, 2.4);
    expect(steady).toBeGreaterThan(0.05);
    expect(loudest(samples, RATE, 2.95, 3)).toBeLessThan(steady * 0.25);   // nearly silent by the end
  });

  it("leaves the skipped pictures' time out: as long as what plays, the music going on after the cut", async () => {
    // 3 s of pictures, the middle second skipped: a 2 s mix, the tune playing in both halves.
    const mix = await mixSounds([createSoundClip("background/ukulele", 0)], 8, [{ start: 0, end: 8 }, { start: 16, end: 24 }], RATE);
    expect(mix!.duration).toBeCloseTo(2, 2);
    const samples = mix!.getChannelData(0);
    expect(loudest(samples, RATE, 0.2, 0.9)).toBeGreaterThan(0.05);
    expect(loudest(samples, RATE, 1.1, 1.4)).toBeGreaterThan(0.05);
  });

  // A clip's own length (resized on the timeline).
  it("plays a clip cut short only as long as it is, then stops", async () => {
    // The 30 s tune, cut to 8 ticks (1 s) at 8 per second, in a 3 s animation.
    const mix = await mixSounds([{ ...createSoundClip("background/ukulele", 0), length: 8 }], 8, whole(24), RATE);
    const samples = mix!.getChannelData(0);
    expect(loudest(samples, RATE, 0.2, 0.9)).toBeGreaterThan(0.05);
    expect(loudest(samples, RATE, 1.05, 3)).toBe(0);   // silent once it's over
  });

  it("plays a clip made longer than its sound by starting the sound again", async () => {
    const own = soundSeconds("cartoon/pop");
    const mix = await mixSounds([{ ...createSoundClip("cartoon/pop", 0), length: 16 }], 8, whole(24), RATE);   // 2 s of a short pop
    const samples = mix!.getChannelData(0);
    expect(loudest(samples, RATE, own + 0.01, own * 2)).toBeGreaterThan(0.05);   // heard again after its own end
    expect(loudest(samples, RATE, 2.05, 3)).toBe(0);                              // and not past the clip's
  });
});

// A mono buffer as a 16-bit WAV file.
function wav(buffer: AudioBuffer): Blob {
  const samples = buffer.getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true));
  return new Blob([view.buffer], { type: "audio/wav" });
}
