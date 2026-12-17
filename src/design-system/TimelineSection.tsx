"use client";

import { CopyPlus, ImagePlus, Music, Plus, Redo2, Trash2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { type CSSProperties } from "react";
import { SHAPE, TEXT } from "@/core/model";
import { ObjectIcon } from "@/studio/ObjectIcon";
import { DEFAULT_LAYERS } from "@/studio/remembered";
import { LayersMenu } from "@/studio/timeline/LayersMenu";
import { Section, Specimen } from "./Specimen";
import { photo } from "./photo";

const nothing = () => {};

export function TimelineSection() {
  return (
    <Section id="timeline" meta="src/studio/timeline. Time is in ticks (1/fps); widths and positions follow time. Drags are pointer events." title="Timeline">
      <Specimen label="The timeline" meta="section.timeline: .timeline-tools (LayersMenu, small icon buttons, span.tools-gap) and .timeline-scroll with .playhead (left, width), .ruler(.has-gradations) with .ruler-label, ol.track of li.frame (role=option, is-selected, is-on-stage; .thumb, .frame-number, .grip when selected) ending in .next-slot, .overlay-track of .overlay-bar (--lane, --lanes, .edge is-start/is-end), .sound-track of .sound-bar. Styles: _timeline.scss, _frame.scss. The playhead is the selection. is-minimized makes it short." note="bare cardboard, edge to edge; the tools a tab on it, cut at 45°; the ruler's gradations (a setting, off at first); the red playhead behind the selected picture, with its grip; objects in time, sounds" wide studio>
        <section className="timeline ds-timeline">
          <div className="timeline-tools">
            <LayersMenu layers={DEFAULT_LAYERS} onChange={nothing} />
            <span className="tools-gap" />
            <button type="button" className="icon-button is-small"><ZoomOut size={20} /></button>
            <button type="button" className="icon-button is-small"><ZoomIn size={20} /></button>
            <span className="tools-gap" />
            <button type="button" className="icon-button is-small" aria-label="Undo"><Undo2 size={20} /></button>
            <button type="button" className="icon-button is-small" aria-label="Redo"><Redo2 size={20} /></button>
            <span className="tools-gap" />
            <button type="button" className="icon-button is-small"><CopyPlus size={20} /></button>
            <button type="button" className="icon-button is-small"><ImagePlus size={20} /></button>
            <button type="button" className="icon-button is-small"><Trash2 size={20} /></button>
          </div>
          <div className="timeline-scroll">
            <div className="playhead" style={{ left: "calc(var(--timeline-inset) + 80px)", width: 200 }} />
            <div className="ruler has-gradations" style={{ backgroundSize: "40px 6px, 100% 1px" }}>
              {[0, 1, 2, 3].map((at) => <span key={at} className="ruler-label" style={{ left: at * 160 }}>{at}s</span>)}
            </div>
            <ol className="track" style={{ "--thumb-ratio": "16 / 9" } as CSSProperties}>
              <TimelinePicture number={1} width={80} index={0} />
              <TimelinePicture number={2} width={200} index={1} selected />
              <TimelinePicture number={3} width={100} index={2} onStage />
              <TimelinePicture number={4} width={80} index={3} />
              <li className="next-slot" aria-hidden="true"><span className="next-button"><Plus size={28} strokeWidth={3.5} /><span className="next-hint">Insert frame</span></span></li>
            </ol>
            <div className="overlay-track" style={{ width: 640, "--lanes": 2 } as CSSProperties}>
              <OverlayBar left={0} width={240} lane={0} kind={TEXT} text="Once upon a time" />
              <OverlayBar left={120} width={220} lane={1} kind={SHAPE} text="arrow" selected />
            </div>
            <div className="sound-track" style={{ width: 640, "--lanes": 1 } as CSSProperties}>
              <div className="sound-bar" style={{ left: 40, width: 120, "--lane": 0 } as CSSProperties}><span className="bar-label"><Music size={14} /><span>Boing</span></span></div>
              <div className="sound-bar is-selected" style={{ left: 300, width: 80, "--lane": 0 } as CSSProperties}><span className="bar-label"><Music size={14} /><span>Pop</span></span></div>
            </div>
          </div>
        </section>
      </Specimen>
    </Section>
  );
}

// A picture on the timeline, as TimelineFrame draws it (its thumbnail is a plain colour here).
function TimelinePicture({ number, width, index, selected = false, onStage = false }: { number: number; width: number; index: number; selected?: boolean; onStage?: boolean }) {
  return (
    <li role="option" aria-selected={selected} aria-label={`Picture ${number}`} className={`frame${selected ? " is-selected" : ""}${onStage ? " is-on-stage" : ""}`} style={{ width }}>
      <span className="picture">
        <span className="thumb"><span className="view"><span className="photo" style={photo(index)} /></span></span>
        {width >= 24 && <span className="frame-number">{number}</span>}
      </span>
      {selected && <span className="grip" aria-hidden="true" />}
    </li>
  );
}

// A bar on the overlay track, as OverlayTrack draws it.
function OverlayBar({ left, width, lane, kind, text, selected = false }: { left: number; width: number; lane: number; kind: string; text: string; selected?: boolean }) {
  return (
    <div className={`overlay-bar${selected ? " is-selected" : ""}`} style={{ left, width, "--lane": lane } as CSSProperties}>
      <span className="edge is-start" />
      <span className="bar-label"><ObjectIcon kind={kind} size={14} /><span>{text}</span></span>
      <span className="edge is-end" />
    </div>
  );
}
