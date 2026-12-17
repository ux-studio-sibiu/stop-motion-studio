"use client";

import { Section, Specimen } from "./Specimen";
import { photo } from "./photo";

export function StageSection() {
  return (
    <Section id="stage" meta="src/studio/styles/_stage.scss and _pieces.scss (shared with the capture view). Pictures, previews and exports are drawn by one renderer, src/core/render." title="Stage">
      <Specimen label="The stage, with a picked object" meta="main.stage > .stage-frame, holding the picture, svg.safe-zone (path.veil, line.edge is-top/right/bottom/left) and .nsc-object-editor svg (polygon.object.is-selected, g.handles: circle.corner, line.stem, circle.turn, circle.tail). SVG viewBox is in project pixels, 1280 x 720 here." note="stage frame, safe zone, object handles" wide studio>
        <main className="stage ds-stage-box">
          <div className="stage-frame">
            <div className="ds-picture" style={photo(1)} />
            <svg className="safe-zone" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
              <path className="veil" fillRule="evenodd" d="M0 0h1280v720h-1280z M36 20v680h1208v-680z" />
              <line className="edge is-top" x1={0} y1={20} x2={1280} y2={20} />
              <line className="edge is-right" x1={1244} y1={0} x2={1244} y2={720} />
              <line className="edge is-bottom" x1={0} y1={700} x2={1280} y2={700} />
              <line className="edge is-left" x1={36} y1={0} x2={36} y2={720} />
            </svg>
            <div className="nsc-object-editor">
              <svg viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
                <polygon className="object is-selected" points="384,58 896,58 896,230 384,230" />
                <g className="handles">
                  {[[384, 58], [896, 58], [896, 230], [384, 230]].map(([x, y], i) => <circle key={i} className="corner" cx={x} cy={y} r={14} />)}
                  <line className="stem" x1={640} y1={58} x2={640} y2={15} />
                  <circle className="turn" cx={640} cy={15} r={18} />
                  <circle className="tail" cx={512} cy={310} r={14} />
                </g>
              </svg>
            </div>
          </div>
        </main>
      </Specimen>
    </Section>
  );
}
