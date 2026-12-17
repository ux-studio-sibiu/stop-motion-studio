"use client";

import { Camera, CopyPlus, Download, Eraser, Layers, Pencil, Play, Redo2, Trash2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { FILLS, INKS, Swatches } from "@/studio/Swatches";
import { Section, Specimen } from "./Specimen";

const nothing = () => {};

export function ControlsSection() {
  return (
    <Section id="controls" meta="Buttons: src/styles/_controls.scss, global. Fields, tick boxes and swatches: src/studio/styles/_fields.scss, only inside .nsc-studio .nsc-side-panel or .nsc-object-float." title="Controls">
      <Specimen label="Icon buttons" meta=".icon-button, at least var(--hit) square, outline var(--line-width) var(--color-border), --radius-small. Variants: is-on (toggled, green tint; also set aria-pressed), is-primary (red, capture), is-go (green, play), is-danger (delete), disabled attribute. Icon plus optional span text; lucide size 24." note="normal, on, disabled, primary, go, danger" studio>
        <div className="ds-row">
          <button type="button" className="icon-button"><Undo2 size={24} /></button>
          <button type="button" className="icon-button"><Download size={24} /><span>Save as GIF</span></button>
          <button type="button" className="icon-button is-on"><Layers size={24} /><span>On</span></button>
          <button type="button" className="icon-button" disabled><Redo2 size={24} /></button>
          <button type="button" className="icon-button is-primary"><Camera size={24} />Turn on camera</button>
          <button type="button" className="icon-button is-go"><Play size={24} />Play</button>
          <button type="button" className="icon-button is-danger"><Trash2 size={20} /><span>Delete</span></button>
        </div>
      </Specimen>
      <Specimen label="Small icon buttons" meta=".icon-button.is-small: 2.5rem, lucide size 18 to 20. For secondary tools and menus." note="the timeline's tools, menus" studio>
        <div className="ds-row">
          <button type="button" className="icon-button is-small"><ZoomOut size={20} /></button>
          <button type="button" className="icon-button is-small"><ZoomIn size={20} /></button>
          <button type="button" className="icon-button is-small"><CopyPlus size={20} /></button>
          <button type="button" className="icon-button is-small is-on">2</button>
          <button type="button" className="icon-button is-small is-danger"><Trash2 size={18} /><span>Clear drawing</span></button>
        </div>
      </Specimen>
      <Specimen label="Capture button" meta=".big-button.is-capture: 5.5rem round, red, presses down when clicked. In .camera-controls .capture-area with p.picture-count under it (src/features/camera/CameraPanel.tsx)." note="big-button is-capture" studio>
        <div className="camera-controls ds-capture">
          <div className="capture-area">
            <button type="button" className="big-button is-capture" aria-label="Take a picture"><Camera size={40} /></button>
            <p className="picture-count">12 pictures</p>
          </div>
        </div>
      </Specimen>
      <Specimen label="Fields and colour swatches" meta="label.field holds a span label over a select or textarea; label.check holds a checkbox or radio and a span; label.slider holds 'Name: value' and input type=range (.adjust-controls). Focused fields use 1rem text so iOS does not zoom. Colours: <Swatches label colours={INKS or FILLS} value onPick none custom /> from src/studio/Swatches.tsx: none adds a see-through swatch, custom a colour picker (one undo step on close)." note="select, text, checkbox, radio, slider: one border for all; swatches with and without None" basis="40rem" studio>
        <div className="nsc-side-panel ds-loose"><div>
          <div className="ds-fields">
            <div className="ds-stack">
              <label className="field"><span>Shape</span><select defaultValue="speech"><option value="speech">Speech</option><option>Thought</option></select></label>
              <label className="field"><span>Text</span><textarea rows={2} defaultValue="Hello!" /></label>
              <div className="ds-row">
                <label className="check"><input type="checkbox" defaultChecked /><span>Tail</span></label>
                <label className="check"><input type="checkbox" /><span>Off</span></label>
                <label className="check"><input type="radio" name="ds-radio" defaultChecked /><span>One</span></label>
                <label className="check"><input type="radio" name="ds-radio" /><span>Other</span></label>
              </div>
            </div>
            <div className="ds-stack">
              <Swatches label="Text colour" colours={INKS} value={INKS[2][0]} onPick={nothing} />
              <Swatches label="Background colour" colours={FILLS} value="none" none onPick={nothing} />
              <div className="adjust-controls ds-flat">
                <label className="slider"><span>Brightness: 120%</span><input type="range" min={0} max={200} defaultValue={120} /></label>
              </div>
            </div>
          </div>
        </div></div>
      </Specimen>
      <Specimen label="Pencil widths and tools" meta="src/features/draw (DrawPanel.tsx, _draw.scss): .nsc-draw-panel with .tools (two .icon-button, is-on and aria-pressed) and .widths of button.width holding span.dot sized and coloured inline." note="the Draw tab" studio>
        <div className="nsc-draw-panel">
          <div className="tools">
            <button type="button" className="icon-button is-on" aria-pressed="true"><Pencil size={22} /><span>Pencil</span></button>
            <button type="button" className="icon-button"><Eraser size={22} /><span>Eraser</span></button>
          </div>
          <div className="widths">
            {[4, 8, 14, 22].map((size, i) => <button key={size} type="button" className={`width${i === 1 ? " is-on" : ""}`} aria-label={`${size} px`}><span className="dot" style={{ width: size, height: size, background: "#d62828" }} /></button>)}
          </div>
        </div>
      </Specimen>
    </Section>
  );
}
