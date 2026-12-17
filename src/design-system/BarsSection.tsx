"use client";

import { Check, X } from "lucide-react";
import { CameraDemo, PlaybackDemo, StorageDemo } from "./BarsDemos";
import { Section, Specimen } from "./Specimen";

export function BarsSection() {
  return (
    <Section id="bars" meta="Menus: an .option-menu is a .toggle button plus a .more arrow, with .options above it (.opens-below for below), rows .option or .option.is-check (src/studio/styles/_option-menu.scss). Open and close with useDropdown from src/studio/useDropdown.ts." title="Bars and menus">
      <Specimen label="Playback bar, a menu open" meta="PlaybackBar (src/studio/PlaybackBar.tsx) and SeeThroughMenu (src/features/onion-skin); their looks without a store: PlaybackView, SeeThroughView. .play-label stacks Play and Pause in one cell so the width never changes. Sliders name their ends (.range-ends). .counts holds small buttons for one choice of a few." note="Play's options open over the stage; the arrows open one menu or the other" wide studio>
        <PlaybackDemo />
      </Specimen>
      <Specimen label="Words: do" meta="Rules for all interface text." note="as few words and labels as possible, as children read slowly, or not yet: say it once, in the control itself, and let icons, colours and pictures do the rest">
        <ul className="ds-rules is-do">
          <li><Check size={16} aria-hidden="true" /><span>Put the meaning in the value: <b>Large text</b>, <b>Font: Rounded</b>, <b>Spiked bubble</b>, <b>Outline: thick</b>.</span></li>
          <li><Check size={16} aria-hidden="true" /><span>Name only what can&apos;t name itself: a row of colours (<b>Bubble colour</b>), a tick box (<b>Tail</b>).</span></li>
          <li><Check size={16} aria-hidden="true" /><span>An icon button gets a tooltip and a screen-reader name, not a word beside it.</span></li>
          <li><Check size={16} aria-hidden="true" /><span>A slider for a few steps of one thing (outline: none to thick), its value in words above it.</span></li>
          <li><Check size={16} aria-hidden="true" /><span>Every control still has a name for screen readers (aria-label), even when none shows.</span></li>
        </ul>
      </Specimen>
      <Specimen label="Words: don't" meta="Rules for all interface text." note="words that repeat what's already on screen">
        <ul className="ds-rules is-dont">
          <li><X size={16} aria-hidden="true" /><span>A label over a dropdown that already shows its value (<b>Text size</b> over <b>Large</b>).</span></li>
          <li><X size={16} aria-hidden="true" /><span>A label on a text box: what you type in it is the label (a placeholder is enough).</span></li>
          <li><X size={16} aria-hidden="true" /><span>A sentence where a word does, or a word where an icon does.</span></li>
          <li><X size={16} aria-hidden="true" /><span>Repeating the group&apos;s heading in each control under it.</span></li>
        </ul>
      </Specimen>
      <Specimen label="Storage notice" meta="src/studio/StorageNotice.tsx (StorageMessage is the one without a store): .nsc-storage-notice (.is-full when nothing was saved; role=alert then, else status), HardDrive icon 22, p with a strong first sentence, small close button. Fixed at the top centre, 36rem wide at most (studio.scss)." note="almost full, and full" wide studio>
        <StorageDemo />
      </Specimen>
      <Specimen label="Camera tab" meta="<CameraPanel camera canCapture onCapture capturing> from src/features/camera, CaptureSoundToggle as its child. camera is what useCamera returns. With one camera the on/off button has no arrow." note="the real CameraPanel, with two cameras: on/off, and the arrow lists them; the capture sound above them" studio>
        <CameraDemo />
      </Specimen>
    </Section>
  );
}
