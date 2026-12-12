"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, Pause, Play } from "lucide-react";
import { NO_FRAMING } from "@/core/render";
import { useCameraLock } from "@/features/camera/useCameraLock";
import { OnionSkin } from "@/features/onion-skin/OnionSkin";
import { useOwnSoundsOf } from "@/features/sounds/ownSounds";
import { useLeavingIntroSeen } from "@/projects/introSeen";
import { orderedFrames } from "@/store/editorStore";
import { editorStore, useEditor, useShownFrames } from "@/store/useEditor";
import { CameraMessage } from "@/studio/CameraMessage";
import { CameraView } from "@/studio/CameraView";
import { remembered, useRememberedState, useRememberedStudio } from "@/studio/remembered";
import { SafeZone } from "@/studio/SafeZone";
import { StagePicture } from "@/studio/StagePicture";
import { useCamera } from "@/studio/useCamera";
import { useCapture } from "@/studio/useCapture";
import { useHistory } from "@/studio/useHistory";
import { usePlayback } from "@/studio/usePlayback";
import { useProject } from "@/studio/useProject";
import { useStorageWatch } from "@/studio/useStorageWatch";
import { useStudioCommands } from "@/studio/useStudioCommands";
import { CameraSurround } from "./CameraSurround";
import { CaptureStrip } from "./CaptureStrip";
import { OptionsMenu } from "./OptionsMenu";
import { useFullScreen } from "./useFullScreen";
import { useShapeToDevice } from "./useShapeToDevice";
import { useSwipeBack } from "./useSwipeBack";
import { useStageShape } from "@/studio/useProjectSize";
import { CLICKER_KEYS, PHONE_REMOTE_KEYS } from "@/studio/keyboard";
import "@/projects/cardboard-letters/cardboard-letters.css";
import "./_capture.scss";

const REMOTE_KEYS = [...CLICKER_KEYS, ...PHONE_REMOTE_KEYS];   // a clicker's or a phone camera remote's button takes a picture

// The capture view (step 34): the studio for a phone or a tablet (useViewChoice), made for one thing,
// taking pictures. The camera fills the screen's width, a big button takes the next picture, Play
// (at the top left, by the options' cog) plays them, and a strip of pictures runs along the bottom
// from edge to edge: tap one to see it (the big button then goes back to the camera), long-press it
// to delete it. A swipe to the right goes back to the projects. The rest is under the cog
// (OptionsMenu): all projects, full screen, see-through, switch camera, and Share (the video, or a
// backup to finish on the desktop). Sideways first; upright too.
//
// Everything else (lengths, order, extras, drawing, sounds) is the full studio's: the animation
// keeps it all, plays it all here, and is the same animation on both, saved as it changes.
// The same pieces as the studio's (the camera, capture, see-through, playback), only placed
// for a finger; its own root and CSS (.nsc-capture-view), so neither screen's styles reach the other.
export function CaptureView() {
  useLeavingIntroSeen();
  const projectId = useSearchParams().get("project");
  const status = useProject(projectId);
  useOwnSoundsOf(projectId);   // its recorded sounds, so playback plays them
  const projectName = useEditor((state) => state.project?.name);
  const frames = useShownFrames();
  const isPlaying = useEditor((state) => state.isPlaying);
  const camera = useCamera(true);
  const video = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const onVideo = useCallback((element: HTMLVideoElement | null) => { video.current = element; setVideoReady(element !== null); }, []);
  const history = useHistory(projectId);
  const [captureSound] = useRememberedState(remembered.captureSound, true);
  const [framing] = useRememberedState(remembered.cameraFraming(projectId ?? ""), NO_FRAMING);   // as set in the studio, so every picture matches
  useCameraLock(camera.stream);
  const commands = useStudioCommands(projectId, history.run);
  const stageShape = useStageShape();
  usePlayback(false);   // Enter is a phone remote's button here: it takes a picture
  useRememberedStudio();   // see-through, loop and selection, as they were left
  useStorageWatch();
  useShapeToDevice();   // an empty animation: upright with the phone held upright

  // A picture tapped in the strip, shown instead of the camera; none: the camera.
  const [viewing, setViewing] = useState<string | null>(null);
  const shown = viewing !== null && frames.some((frame) => frame.id === viewing) ? viewing : null;   // gone (deleted, here or in another tab): the camera
  const canCapture = shown === null && !isPlaying && camera.status === "live" && status === "ready" && videoReady;
  const { capture, capturing } = useCapture(video, canCapture, history.run, { sound: captureSound, remoteKeys: REMOTE_KEYS });

  const view = (id: string) => { editorStore.getState().pause(); setViewing(id); editorStore.getState().select([id]); };
  // Back to the camera: the last picture selected, so the next one goes at the end.
  const toCamera = () => {
    editorStore.getState().pause();
    setViewing(null);
    const last = orderedFrames(editorStore.getState()).at(-1);
    editorStore.getState().select(last ? [last.id] : []);
  };
  // Delete, from a picture's long-press menu: the next one shown after it, or the camera.
  const remove = async (id: string) => {
    const order = frames.map((frame) => frame.id);
    const at = order.indexOf(id);
    if (!(await commands.deletePictures([id]))) return;
    const next = order.filter((other) => other !== id)[Math.min(at, order.length - 2)];
    if (next) view(next); else toCamera();
  };
  const togglePlay = () => {
    const store = editorStore.getState();
    if (store.isPlaying) store.pause();
    else store.play();
  };

  const fullScreen = useFullScreen();
  const router = useRouter();
  const screen = useRef<HTMLDivElement>(null);
  const stageFrame = useRef<HTMLDivElement>(null);
  const swipeBack = useSwipeBack(screen, () => router.push("/"));
  const nextCamera = () => {
    const ids = camera.devices.map((device) => device.deviceId);
    camera.selectDevice(ids[(ids.indexOf(camera.deviceId ?? "") + 1) % ids.length]);
  };

  if (status === "missing") {
    return (
      <div className="nsc-capture-view is-missing is-ready">
        <div className="missing-message">
          <h1>This animation isn&apos;t here</h1>
          <p>It may have been deleted, or it was made in another browser or on another device.</p>
          <Link className="icon-button is-primary" href="/studio">Start a new animation</Link>
        </div>
      </div>
    );
  }

  const live = shown === null && !isPlaying;
  return (
    <>
    {/* What a swipe back uncovers as the screen slides away: the projects page's graph paper. */}
    <div className="nsc-capture-underlay" aria-hidden="true" />
    <div ref={screen} className={`nsc-capture-view${status !== "loading" ? " is-ready" : ""}${live && camera.stream ? " is-live" : ""}`} tabIndex={-1} data-keyboard-home aria-busy={status === "loading"}>
      <h1 className="project-name visually-hidden">{projectName ?? ""}</h1>

      {/* The camera full screen, dimmed, round the frame: the frame shows exactly the picture it takes. */}
      {live && camera.stream && <CameraSurround stream={camera.stream} framing={framing} area={screen} frame={stageFrame} />}

      {/* A swipe to the right across the stage goes back to the projects (no back button). */}
      <main className="stage" aria-label="Stage" style={stageShape} {...swipeBack}>
        <div ref={stageFrame} className={`stage-frame${capturing ? " is-capturing" : ""}`}>
          {!live ? <StagePicture /> : camera.stream ? (
            <>
              <CameraView stream={camera.stream} onVideo={onVideo} framing={framing} />
              <OnionSkin mode="camera" />
            </>
          ) : <CameraMessage camera={camera} />}
          {(!live || camera.stream) && <SafeZone />}   {/* what the video leaves out: seen here, moved in the full studio */}
        </div>
      </main>

      {/* Top left, in cardboard: the options under a cog (all projects, full screen, see-through,
          switch camera, share), and Play. */}
      <div className="capture-top">
        <OptionsMenu fullScreen={fullScreen} canSwitchCamera={camera.devices.length > 1} onSwitchCamera={nextCamera} />
        <button type="button" className={`icon-button play-button ${isPlaying ? "is-primary" : "is-go"}`} aria-label={isPlaying ? "Pause" : "Play"} disabled={frames.length === 0} onClick={togglePlay}>
          {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}   {/* green to play, red while playing, filled, as the desktop's */}
        </button>
      </div>

      {/* Over the stage's right edge: the big button. With a picture shown, it goes back to the camera. */}
      <div className="capture-controls">
        {live ? (
          <button type="button" className="capture-button" aria-label="Take a picture" disabled={!canCapture} onClick={() => void capture()}><Camera size={34} /></button>
        ) : (
          <button type="button" className="capture-button" aria-label="Back to the camera" onClick={toCamera}><Camera size={34} /></button>
        )}
      </div>

      <CaptureStrip frames={frames} shown={shown} onView={view} onDelete={(id) => void remove(id)} onReorder={(before, after, moved) => void commands.reorderPictures(before, after, moved)} />
    </div>
    </>
  );
}
