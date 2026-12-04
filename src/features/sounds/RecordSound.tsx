"use client";

import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MAX_RECORDING_SECONDS, RecordingError, startRecording, type Recorder, type Recording } from "@/adapters/sound/recorder";
import { appRepository } from "@/adapters/storage/appRepository";
import { newId } from "@/core/model";
import { nextRecordingName, ownSoundId, ownSounds } from "@/core/sound";
import { editorStore, useEditor } from "@/store/useEditor";
import { addSound, placeForSound, type SaveSounds } from "@/studio/soundEditing";
import { loadOwnSounds } from "./ownSounds";

// Recording a sound from the microphone (step 33), at the top of the Sounds tab: Record, then
// Stop (or it stops by itself after MAX_RECORDING_SECONDS). The recording is kept with the
// animation as "My sound 1", "My sound 2"..., listed under My sounds to use again, and put on the
// sound row straight away, like a library sound pressed in: at the first selected picture or the
// playhead, picked and played, as one undoable step.
export function RecordSound({ save }: { save: SaveSounds }) {
  const projectId = useEditor((state) => state.project?.id ?? null);
  const [recorder, setRecorder] = useState<Recorder | null>(null);
  const [starting, setStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const live = useRef<Recorder | null>(null);

  // The seconds so far, whole, while it records.
  useEffect(() => {
    if (!recorder) return;
    const started = performance.now();
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - started) / 1000)), 250);
    return () => clearInterval(timer);
  }, [recorder]);

  // Leaving the tab or the animation while recording throws the recording away (the panel draws
  // this anew for each animation).
  useEffect(() => () => live.current?.cancel(), []);

  const keep = async (recording: Recording | null) => {
    live.current = null;
    setRecorder(null);
    const project = editorStore.getState().project;
    if (!recording || !project) return;
    const id = newId();
    try {
      await appRepository().addRecording({ id, projectId: project.id, blob: recording.blob, name: nextRecordingName(ownSounds().map((entry) => entry.name)), seconds: recording.seconds, createdAt: Date.now() });
      await loadOwnSounds(project.id);
      await addSound(ownSoundId(id), placeForSound(), save);
    } catch (error) {
      console.warn("The recording couldn't be kept", error);
      setProblem("The recording couldn't be kept. Try again.");
    }
  };

  const record = async () => {
    setProblem(null);
    setStarting(true);
    try {
      const started = await startRecording((recording) => void keep(recording));
      live.current = started;
      setSeconds(0);
      setRecorder(started);
    } catch (error) {
      setProblem(error instanceof RecordingError ? error.message : "Recording couldn't start. Try again.");
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="record-sound">
      {recorder ? (
        <button type="button" className="icon-button is-danger" onClick={() => void recorder.stop().then(keep)}>
          <Square size={18} aria-hidden="true" />Stop
        </button>
      ) : (
        <button type="button" className="icon-button" disabled={!projectId || starting} onClick={() => void record()} title={`Record a sound with the microphone: up to ${MAX_RECORDING_SECONDS} seconds`}>
          <Mic size={18} aria-hidden="true" />Record a sound
        </button>
      )}
      {recorder && <p className="record-status" role="status">Recording… {seconds} s</p>}
      {problem && <p className="record-status is-problem" role="status">{problem}</p>}
    </div>
  );
}
