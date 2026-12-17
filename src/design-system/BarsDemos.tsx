"use client";

import { useState } from "react";
import { CameraPanel } from "@/features/camera/CameraPanel";
import { CaptureSoundToggle } from "@/features/camera/CaptureSoundToggle";
import { SeeThroughView } from "@/features/onion-skin/SeeThroughMenu";
import { FPS_OPTIONS } from "@/core/model";
import { DEFAULT_ONION_SKIN, type OnionSkin } from "@/store/editorStore";
import { PlaybackView, VideoSizeLine } from "@/studio/PlaybackBar";
import { StorageMessage } from "@/studio/StorageNotice";
import type { Camera as CameraState } from "@/studio/useCamera";

// The Bars and menus examples that answer to clicks. Their state is the page's own: no store, camera
// or storage, so a reload starts them again, Play's options open.

// PlaybackBar and SeeThroughMenu as they look, on state of the page's own. One menu open at a time,
// closed only by its arrow, so it stays there to look at.
export function PlaybackDemo() {
  const [menu, setMenu] = useState<"play" | "see" | "">("play");
  const [playing, setPlaying] = useState(false);
  const [fps, setFps] = useState<number>(FPS_OPTIONS[2]);
  const [loop, setLoop] = useState(true);
  const [onion, setOnion] = useState<OnionSkin>({ ...DEFAULT_ONION_SKIN, on: true });
  return (
    <div className="ds-menu-room">
      <PlaybackView isPlaying={playing} loop={loop} fps={fps} videoSize={<VideoSizeLine width={1208} height={680} />} open={menu === "play"} onPlay={() => setPlaying(!playing)} onToggle={() => setMenu(menu === "play" ? "" : "play")} onSpeed={setFps} onLoop={setLoop}>
        <SeeThroughView onion={onion} open={menu === "see"} onToggle={() => setMenu(menu === "see" ? "" : "see")} set={(changes) => setOnion({ ...onion, ...changes })} />
      </PlaybackView>
    </div>
  );
}

// The two storage notices; a closed one comes back with Show again.
export function StorageDemo() {
  const [closed, setClosed] = useState({ low: false, full: false });
  return (
    <div className="ds-stack ds-notices">
      {!closed.low && <StorageMessage full={false} onClose={() => setClosed({ ...closed, low: true })} />}
      {!closed.full && <StorageMessage full onClose={() => setClosed({ ...closed, full: true })} />}
      {(closed.low || closed.full) && <div className="ds-row"><button type="button" className="icon-button is-small" onClick={() => setClosed({ low: false, full: false })}>Show again</button></div>}
    </div>
  );
}

const DEVICES = [{ deviceId: "laptop", label: "Integrated Camera" }, { deviceId: "usb", label: "HD Pro Webcam C920" }].map((device) => ({ ...device, kind: "videoinput", groupId: "", toJSON: () => device }) as MediaDeviceInfo);

// The real CameraPanel with two pretend cameras.
export function CameraDemo() {
  const [live, setLive] = useState(true);
  const [deviceId, setDeviceId] = useState("usb");
  const [sound, setSound] = useState(true);
  const camera: CameraState = { status: live ? "live" : "idle", settled: true, stream: null, devices: DEVICES, deviceId, start: () => setLive(true), stop: () => setLive(false), selectDevice: setDeviceId };
  return (
    <div className="nsc-side-panel ds-loose ds-camera-tab">
      <CameraPanel camera={camera} canCapture={live} onCapture={() => {}} capturing={false}><CaptureSoundToggle on={sound} onChange={setSound} /></CameraPanel>
    </div>
  );
}
