// Recording a sound from the microphone (step 33), with the browser's MediaRecorder: the audio as
// the browser makes it (WebM with Opus in Chromium and Firefox, MP4 in Safari), and how long it is.
// The microphone is asked for when a recording starts, and let go as soon as it stops.

export const MAX_RECORDING_SECONDS = 15;   // a sound effect or a line of speech, not a song

export type Recording = { blob: Blob; seconds: number };
export type Recorder = {
  // Ends the recording: the sound, or null if nothing was recorded.
  stop: () => Promise<Recording | null>;
  // Ends it and throws it away (the tab closed, another animation opened).
  cancel: () => void;
};

// Why recording can't start, in words for the child (or the grown-up helping).
export class RecordingError extends Error {
  constructor(readonly reason: "unsupported" | "denied") {
    super(reason === "unsupported" ? "This browser can't record sound." : "The microphone isn't available. Allow it for this page to record.");
    this.name = "RecordingError";
  }
}

// Starts recording; `onLimit` is called if it reaches MAX_RECORDING_SECONDS, when it stops by itself
// (the recording is then handed to it).
export async function startRecording(onLimit: (recording: Recording | null) => void): Promise<Recorder> {
  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) throw new RecordingError("unsupported");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    throw new RecordingError("denied");
  }
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  const started = performance.now();
  recorder.addEventListener("dataavailable", (event) => { if (event.data.size > 0) chunks.push(event.data); });
  const ended = new Promise<void>((resolve) => recorder.addEventListener("stop", () => resolve(), { once: true }));
  recorder.start();

  let finished = false;
  const release = () => { for (const track of stream.getTracks()) track.stop(); };
  const finish = async (): Promise<Recording | null> => {
    if (finished) return null;
    finished = true;
    clearTimeout(limit);
    if (recorder.state !== "inactive") recorder.stop();
    await ended;
    release();
    const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || "audio/webm" });
    if (blob.size === 0) return null;
    return { blob, seconds: await lengthOf(blob, (performance.now() - started) / 1000) };
  };
  const limit = setTimeout(() => { void finish().then(onLimit); }, MAX_RECORDING_SECONDS * 1000);

  return {
    stop: finish,
    cancel: () => { if (finished) return; finished = true; clearTimeout(limit); if (recorder.state !== "inactive") recorder.stop(); release(); },
  };
}

// How long the recorded audio is, decoded (a recorder's WebM doesn't say); `fallback` (the time it
// ran) if it can't be decoded.
async function lengthOf(blob: Blob, fallback: number): Promise<number> {
  try {
    const buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
    return buffer.duration > 0 ? buffer.duration : fallback;
  } catch {
    return fallback;
  }
}
