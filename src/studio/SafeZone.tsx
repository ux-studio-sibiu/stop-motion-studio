"use client";

import { MoveHorizontal, MoveVertical } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { MIN_INSIDE, safeZoneOf, sameSafeZone, snapSafeZone, type SafeZone as Zone } from "@/core/model";
import { zoneRect } from "@/core/render";
import { editorStore, useEditor } from "@/store/useEditor";
import { useProjectSize } from "@/studio/useProjectSize";

type Side = keyof Zone;
const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];
const ACROSS: Record<Side, boolean> = { top: true, bottom: true, left: false, right: false };   // a line across the picture (top, bottom), or down it
const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };
const NAMES: Record<Side, string> = { top: "Top", right: "Right", bottom: "Bottom", left: "Left" };

// The safe zone on the stage: what the video and the GIF leave out, veiled, and a dotted line along
// each side that cuts something, each right across the picture (top and bottom from edge to edge,
// left and right from top to bottom). Drawn in project px (the SVG's viewBox), over the camera or
// the picture, which fill the stage the same way. It never takes the pointer itself.
//
// With `onChange` (the full studio), its lines move: while Shift is held, each shows a move arrow
// on it, level with the middle of what's inside (all four; a side that cuts nothing on the picture's
// edge), and is dragged by it, or anywhere along it. Only the stage changes while dragging (the
// store's preview), with the size the video will be in the middle; letting go saves one undoable
// step. Dragged past the picture's edge, that side cuts nothing; never closer to its opposite line
// than MIN_INSIDE of the picture.
export function SafeZone({ onChange }: { onChange?: (from: Zone, to: Zone) => Promise<boolean> }) {
  const project = useEditor((state) => state.project);
  const preview = useEditor((state) => state.safeZonePreview);
  const size = useProjectSize();
  const zone = preview ?? safeZoneOf(project ?? size);
  const shift = useShiftHeld(Boolean(onChange));
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ side: Side; from: Zone } | null>(null);
  const [dragging, setDragging] = useState(false);
  const editing = Boolean(onChange) && (shift || dragging);

  const inside = zoneRect(size, zone);
  const at: Record<Side, number> = { top: inside.y, bottom: inside.y + inside.height, left: inside.x, right: inside.x + inside.width };   // each line, in project px
  const cuts = SIDES.some((side) => zone[side] > 0);
  const shown = SIDES.filter((side) => zone[side] > 0 || editing);

  const start = (side: Side) => (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !onChange) return;
    event.preventDefault();
    event.stopPropagation();   // nothing under it (moving the picture, an object, drawing) starts too
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { side, from: zone };
    setDragging(true);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    const box = layer.current?.getBoundingClientRect();
    if (!now || !box || box.width === 0 || box.height === 0) return;
    const reach: Record<Side, number> = {
      top: (event.clientY - box.top) / box.height,
      bottom: (box.bottom - event.clientY) / box.height,
      left: (event.clientX - box.left) / box.width,
      right: (box.right - event.clientX) / box.width,
    };
    const current = editorStore.getState().safeZonePreview ?? now.from;
    const most = 1 - MIN_INSIDE - current[OPPOSITE[now.side]];   // the dragged line gives way, never the other
    const next = { ...current, [now.side]: Math.min(most, Math.max(0, reach[now.side])) };   // past the picture's edge: 0, cuts nothing
    editorStore.getState().previewSafeZone(snapSafeZone(size, next));
  };
  const end = () => {
    const now = drag.current;
    drag.current = null;
    setDragging(false);
    const to = editorStore.getState().safeZonePreview;
    if (!now || !to || !onChange) return;
    if (sameSafeZone(to, now.from)) { editorStore.getState().previewSafeZone(null); return; }
    void onChange(now.from, to).then((ok) => { if (!ok) editorStore.getState().previewSafeZone(null); });
  };

  const { width, height } = size;
  const middle = { x: ((inside.x + inside.width / 2) / width) * 100, y: ((inside.y + inside.height / 2) / height) * 100 };   // of what's inside, in % of the picture: each arrow there along its line
  const hole = `M${inside.x} ${inside.y}h${inside.width}v${inside.height}h${-inside.width}z`;
  return (
    <>
      {(cuts || editing) && (
        <svg className="safe-zone" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          {cuts && <path className="veil" fillRule="evenodd" d={`M0 0h${width}v${height}h${-width}z ${hole}`} />}
          {shown.map((side) => ACROSS[side]
            ? <line key={side} className={`edge is-${side}`} x1={0} y1={at[side]} x2={width} y2={at[side]} />
            : <line key={side} className={`edge is-${side}`} x1={at[side]} y1={0} x2={at[side]} y2={height} />)}
        </svg>
      )}
      {onChange && (
        <div ref={layer} className={`safe-zone-handles${editing ? " is-editing" : ""}`}>
          {editing && SIDES.map((side) => (
            <div key={side} className={`safe-zone-handle is-${side}`} role="separator" aria-orientation={ACROSS[side] ? "horizontal" : "vertical"} aria-label={`${NAMES[side]} line of the safe zone`}
              style={ACROSS[side] ? { top: `${(at[side] / height) * 100}%` } : { left: `${(at[side] / width) * 100}%` }}
              onPointerDown={start(side)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
              <span className="arrow" style={ACROSS[side] ? { left: `${middle.x}%` } : { top: `${middle.y}%` }}>{ACROSS[side] ? <MoveVertical size={18} strokeWidth={2.5} /> : <MoveHorizontal size={18} strokeWidth={2.5} />}</span>
            </div>
          ))}
          {editing && (
            <span className="safe-zone-size" style={{ left: `${middle.x}%`, top: `${middle.y}%` }}>{inside.width} × {inside.height}</span>
          )}
        </div>
      )}
    </>
  );
}

// Whether Shift is held now (only listened for when `on`). Let go when the window loses focus too,
// so a Shift released in another window doesn't leave the lines movable.
function useShiftHeld(on: boolean): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!on) return;
    const down = (event: KeyboardEvent) => { if (event.key === "Shift") setHeld(true); };
    const up = (event: KeyboardEvent) => { if (event.key === "Shift") setHeld(false); };
    const away = () => setHeld(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", away);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", away);
      setHeld(false);
    };
  }, [on]);
  return held;
}
