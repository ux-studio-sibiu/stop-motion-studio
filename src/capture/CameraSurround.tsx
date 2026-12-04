"use client";

import { useEffect, useRef, type RefObject } from "react";
import { cameraAround, type Framing } from "@/core/render";

// The capture view's camera, full screen: the whole live picture behind everything, dimmed, lined up
// with the stage's frame (cameraAround), so the frame, bright, shows exactly the picture a capture
// takes, and the rest of what the camera sees lies round it, at the same size. Placed in the view's
// own px (its root, `area`), again whenever the view, the frame or the camera's picture changes size.
export function CameraSurround({ stream, framing, area, frame }: { stream: MediaStream; framing: Framing; area: RefObject<HTMLElement | null>; frame: RefObject<HTMLElement | null> }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current;
    const box = area.current;
    const inside = frame.current;
    if (!element || !box || !inside) return;
    element.srcObject = stream;

    const place = () => {
      const outer = box.getBoundingClientRect();
      const shown = inside.getBoundingClientRect();
      const around = cameraAround(element.videoWidth, element.videoHeight, shown.width, shown.height, framing);
      const left = shown.left - outer.left + around.x;
      const top = shown.top - outer.top + around.y;
      element.style.setProperty("left", `${left}px`);
      element.style.setProperty("top", `${top}px`);
      element.style.setProperty("width", `${around.width}px`);
      element.style.setProperty("height", `${around.height}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    observer.observe(inside);
    element.addEventListener("loadedmetadata", place);
    element.addEventListener("resize", place);   // the camera's picture changing size (turned, switched)
    return () => {
      observer.disconnect();
      element.removeEventListener("loadedmetadata", place);
      element.removeEventListener("resize", place);
      element.srcObject = null;
    };
  }, [stream, framing, area, frame]);

  return <div className="camera-surround" aria-hidden="true"><video ref={video} autoPlay playsInline muted /></div>;
}
