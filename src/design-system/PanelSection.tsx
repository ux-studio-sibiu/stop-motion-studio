"use client";

import { Camera, Image as ImageIcon, Pencil, RotateCcw, Shapes } from "lucide-react";
import { PanelTab, SidePanel } from "@/studio/SidePanel";
import { Section, Specimen } from "./Specimen";

const nothing = () => {};

export function PanelSection() {
  return (
    <Section id="panel" meta="src/studio/SidePanel.tsx and styles/_side-panel.scss: <SidePanel active onChange><PanelTab id label title icon>...</PanelTab></SidePanel>. A new tab is one more PanelTab child. Which tab is open belongs to the caller and is remembered." title="Side panel" intro="The tabs stick out of the panel's left edge: the open one joins it, the others are pushed back behind it.">
      <Specimen label="Side panel with its tabs" meta="Tab icons are lucide size 31. Arrow up and down move between tabs. A hidden tab keeps its state. Inside: .number-field (span, then .input with the number and its unit), .buttons, .adjust-controls, p.hint for muted help. Each tab's styles live in its feature folder. The panel is cardboard and keeps light colours in both schemes." note="the real SidePanel, with the Picture tab open" wide studio>
        <div className="ds-panel-frame">
          <SidePanel active="picture" onChange={nothing}>
            <PanelTab id="camera" label="Camera" icon={<Camera size={31} />}><p className="placeholder">The camera&apos;s tab.</p></PanelTab>
            <PanelTab id="picture" label="Picture" title="Adjust your picture" icon={<ImageIcon size={31} />}>
              <div className="picture-controls">
                <div className="fields">
                  <label className="number-field"><span>Left / right</span><span className="input"><input type="number" defaultValue={0} /><span>px</span></span></label>
                  <label className="number-field"><span>Size</span><span className="input"><input type="number" defaultValue={109} /><span>%</span></span></label>
                </div>
                <div className="buttons"><button type="button" className="icon-button is-small"><RotateCcw size={20} /><span>Reset</span></button></div>
              </div>
              <div className="adjust-controls">
                <label className="slider"><span>Brightness: 100%</span><input type="range" min={0} max={200} defaultValue={100} /></label>
                <label className="slider"><span>Contrast: 100%</span><input type="range" min={0} max={200} defaultValue={100} /></label>
              </div>
              <p className="hint">A line of help in muted text.</p>
            </PanelTab>
            <PanelTab id="objects" label="Objects" icon={<Shapes size={31} />}><p className="placeholder">Objects.</p></PanelTab>
            <PanelTab id="draw" label="Draw" icon={<Pencil size={31} />}><p className="placeholder">Drawing.</p></PanelTab>
          </SidePanel>
        </div>
      </Specimen>
      <Specimen label="Scrollbar" meta="No custom scrollbar: the browser's own, track see-through; .panel scrolls when its content is long." note="the browser's own, its track see-through" studio>
        <div className="nsc-side-panel ds-scroller">
          <section className="panel">
            <h2 className="panel-title">A long tab</h2>
            {Array.from({ length: 12 }, (_, i) => <p key={i} className="hint">Line {i + 1} of a tab long enough to scroll.</p>)}
          </section>
        </div>
      </Specimen>
    </Section>
  );
}
