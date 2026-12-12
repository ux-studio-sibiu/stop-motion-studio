"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { gapAt, moveIds, sameOrder, type Frame } from "@/core/model";
import { Thumb } from "@/studio/timeline/Thumb";
import { optionId } from "@/studio/timeline/useTimelineSelection";
import { useThumbRatio } from "@/studio/useProjectSize";

const HOLD_MS = 500;   // how long a press lasts before it's a long press
const STILL_PX = 8;    // how far a finger may move and still be pressing (more: it's scrolling the strip, or, once held, dragging)
const EDGE_PX = 48;    // dragged this near the strip's ends, it scrolls
const EDGE_SPEED = 14; // px it scrolls a move there

// The capture view's pictures (step 34), along the bottom from edge to edge: every picture the same
// size, in order, scrolling sideways with a finger. Tap a picture to see it on the stage (the big
// button then goes back to the camera). After each new picture it scrolls to the end, so the newest
// is always in view.
// A long press on a picture shows it and opens its menu above it (Delete, an icon); moving the
// finger on from there picks the picture up instead, and it's dragged to a new place, as on the
// desktop's timeline: a marker shows where it lands, the strip scrolls near its ends, and letting
// go moves it there (one step, onReorder, which the full studio can undo). The keyboard's way to the menu: the
// context-menu key, or Shift+F10, on a picture.
export function CaptureStrip({ frames, shown, onView, onDelete, onReorder }: {
  frames: readonly Frame[]; shown: string | null;
  onView: (id: string) => void; onDelete: (id: string) => void;
  onReorder: (before: string[], after: string[], moved: string[]) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ id: string; left: number } | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; gap: number; marker: number } | null>(null);
  const press = useRef<{ id: string; pointerId: number; x: number; y: number; timer: ReturnType<typeof setTimeout> | null; held: boolean } | null>(null);
  const held = useRef(false);   // the click that ends a long press, a drag or a scroll isn't a tap
  const scrolling = useRef<{ pointerId: number; x: number; last: number; moving: boolean } | null>(null);

  // A picture added (or the camera chosen): the end in view. One tapped: that one.
  useEffect(() => {
    const element = strip.current;
    if (!element) return;
    if (shown) element.querySelector<HTMLElement>(`[data-frame="${shown}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    else element.scrollLeft = element.scrollWidth;
  }, [frames.length, shown]);

  // The menu closes on a press anywhere else, and when its picture goes.
  useEffect(() => {
    if (!menu) return;
    const away = (event: globalThis.PointerEvent) => { if (!(event.target as Element).closest(".frame-menu, .strip-picture")) setMenu(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menu]);
  const thumbRatio = useThumbRatio();   // the pictures' shape, upright or wide
  const open = menu && frames.some((frame) => frame.id === menu.id) ? menu : null;

  // Once a picture is held, a finger moves it, not the strip or the page (from the hold on, before
  // React has drawn anything: the browser decides at the first move).
  useEffect(() => {
    const still = (event: TouchEvent) => { if (press.current?.held) event.preventDefault(); };
    window.addEventListener("touchmove", still, { passive: false });
    return () => window.removeEventListener("touchmove", still);
  }, []);

  const openMenu = (id: string, button: HTMLElement) => {
    const box = root.current?.getBoundingClientRect();
    const at = button.getBoundingClientRect();
    onView(id);
    setMenu({ id, left: at.left + at.width / 2 - (box?.left ?? 0) });
  };

  // Where a picture dragged to x lands: the gap among the others (core/model: gapAt), and the
  // marker's place in the strip's box.
  const landing = (id: string, x: number) => {
    const items = [...(strip.current?.querySelectorAll<HTMLElement>("[data-frame]") ?? [])].filter((item) => item.dataset.frame !== id);
    const slots = items.map((item) => { const box = item.getBoundingClientRect(); return { start: box.left, width: box.width }; });
    const gap = gapAt(slots, x);
    const last = slots.at(-1);
    const edge = gap < slots.length ? slots[gap].start : last ? last.start + last.width : x;
    return { gap, marker: edge - (root.current?.getBoundingClientRect().left ?? 0) - 4 };
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0) return;
    const button = event.currentTarget;
    const pointerId = event.pointerId;
    held.current = false;
    const current = { id, pointerId, x: event.clientX, y: event.clientY, timer: null as ReturnType<typeof setTimeout> | null, held: false };
    current.timer = setTimeout(() => {
      current.held = true;
      current.timer = null;
      held.current = true;
      try { button.setPointerCapture(pointerId); } catch { /* already up */ }
      openMenu(id, button);
    }, HOLD_MS);
    press.current = current;
  };
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = press.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const far = Math.hypot(event.clientX - current.x, event.clientY - current.y) > STILL_PX;
    if (!current.held) { if (far) endPress(); return; }   // moved before the hold: scrolling the strip
    if (!drag && !far) return;
    // Held and moving: dragging the picture.
    setMenu(null);
    const scroller = strip.current;
    if (scroller) {
      const box = scroller.getBoundingClientRect();
      if (event.clientX < box.left + EDGE_PX) scroller.scrollBy({ left: -EDGE_SPEED, behavior: "instant" });
      else if (event.clientX > box.right - EDGE_PX) scroller.scrollBy({ left: EDGE_SPEED, behavior: "instant" });
    }
    setDrag({ id: current.id, x: event.clientX, y: event.clientY, ...landing(current.id, event.clientX) });
  };
  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const current = press.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (drag) {
      const before = frames.map((frame) => frame.id);
      const after = moveIds(before, [drag.id], drag.gap);
      if (!sameOrder(before, after)) onReorder(before, after, [drag.id]);
      setDrag(null);
    }
    endPress();
  };
  // A finger scrolls the strip itself: the browser never gets the drag (touch-action: none on the
  // strip), so it can't take a sideways drag on a strip with nothing to scroll for its own back
  // swipe. Not while a picture is held (that drag moves the picture), nor for a mouse (its wheel).
  const scrollStart = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") scrolling.current = { pointerId: event.pointerId, x: event.clientX, last: event.clientX, moving: false };
  };
  const scrollMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = scrolling.current;
    if (!current || current.pointerId !== event.pointerId || press.current?.held) return;
    if (!current.moving && Math.abs(event.clientX - current.x) <= STILL_PX) return;
    if (!current.moving) { current.moving = true; held.current = true; }   // a scroll: the click it ends with isn't a tap
    strip.current?.scrollBy({ left: current.last - event.clientX, behavior: "instant" });
    current.last = event.clientX;
  };
  const scrollEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (scrolling.current?.pointerId !== event.pointerId) return;
    const moved = scrolling.current.moving;
    scrolling.current = null;
    if (moved) setTimeout(() => { held.current = false; }, 0);   // after the click that follows, if any
  };

  const endPress = () => { if (press.current?.timer) clearTimeout(press.current.timer); press.current = null; };
  const cancel = () => { endPress(); setDrag(null); };

  const dragged = drag ? frames.find((frame) => frame.id === drag.id) : undefined;
  return (
    <div ref={root} className="capture-strip" style={{ "--thumb-ratio": thumbRatio } as CSSProperties}>
      {/* The pictures to pick from, one shown at a time. */}
      <div ref={strip} className="strip" onScroll={() => { if (!press.current?.held) endPress(); }}
        onPointerDown={scrollStart} onPointerMove={scrollMove} onPointerUp={scrollEnd} onPointerCancel={scrollEnd}>
        <ol role="listbox" aria-label="Pictures" aria-orientation="horizontal">
          {frames.map((frame, index) => (
            <li key={frame.id} role="presentation" data-frame={frame.id}>
              <button type="button" role="option" id={optionId(frame.id)} className={`strip-picture${frame.id === shown ? " is-shown" : ""}${frame.empty ? " is-empty" : ""}${frame.id === drag?.id ? " is-lifted" : ""}`} aria-label={`Picture ${index + 1}`} aria-selected={frame.id === shown}
                onPointerDown={(event) => onPointerDown(event, frame.id)} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={cancel}
                onContextMenu={(event) => { event.preventDefault(); if (!held.current) openMenu(frame.id, event.currentTarget); }}
                onClick={() => { if (held.current) { held.current = false; return; } setMenu(null); onView(frame.id); }}>
                <Thumb frame={frame} />
                <span className="number" aria-hidden="true">{index + 1}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      {drag && <span className="drop-marker" style={{ left: drag.marker }} aria-hidden="true" />}
      {drag && dragged && <span className="drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true"><Thumb frame={dragged} /></span>}
      {open && (
        <div className="frame-menu" role="menu" aria-label={`Picture ${frames.findIndex((frame) => frame.id === open.id) + 1}`} style={{ left: open.left }}>
          <button type="button" role="menuitem" className="icon-button is-danger" aria-label="Delete picture" title="Delete picture" autoFocus onClick={() => { setMenu(null); onDelete(open.id); }}><Trash2 size={22} /></button>
        </div>
      )}
    </div>
  );
}
