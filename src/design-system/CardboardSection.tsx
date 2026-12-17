"use client";

import { ChevronLeft, Pause, Play } from "lucide-react";
import { type CSSProperties } from "react";
import { GifExportMenu } from "@/features/gif-export/GifExportMenu";
import { VideoExportButton } from "@/features/video-export/VideoExportButton";
import { SeeThroughView } from "@/features/onion-skin/SeeThroughMenu";
import { HelpButton } from "@/studio/HelpButton";
import { DEFAULT_ONION_SKIN } from "@/store/editorStore";
import { PlaybackView } from "@/studio/PlaybackBar";
import { SaveMenu } from "@/studio/SaveMenu";
import { Section, Specimen } from "./Specimen";

const nothing = () => {};

export function CardboardSection() {
  return (
    <Section id="cardboard" meta="@use '@/styles/cardboard' as *; (src/styles/_cardboard.scss). The cardboard colours, shadow and classes also need import '@/projects/cardboard-letters/cardboard-letters.css'. Mixins: cardboard($edge, $shadow: true | box | none), cardboard-paper($colour), cardboard-button($edge, $lift: true), cardboard-split($edge), cardboard-lift, cardboard-letter-tile. Use shadow box (not a filter) on a piece that holds things fixed to the window. Square corners, no easing or transitions." title="Cardboard" intro="The studio's look, as on the home page (@/styles/cardboard): pieces of cardboard, square, with paper pasted on them up to the corrugated rim. Under the pointer, white paper goes a shade darker and coloured paper lighter; nothing moves or eases (stop motion).">
      <Specimen label="Pieces" meta="Bare: @include cardboard(8px). With paper: add @include cardboard-paper; --paint sets its colour, --paper-margin the extra bare rim. Lifted: @include cardboard-lift, usually on hover. The ds-cardboard classes here are demo only: use the mixins on your own class." note="cardboard(): bare; cardboard-paper(): white paper, or a colour through --paint; --paper-margin leaves more cardboard round it; cardboard-lift: picked up" wide>
        <div className="ds-row ds-pieces">
          <div className="ds-cardboard"><span>Bare</span></div>
          <div className="ds-cardboard has-paper"><span>Paper</span></div>
          <div className="ds-cardboard has-paper" style={{ "--paper-margin": "0.375rem" } as CSSProperties}><span>Margin</span></div>
          <div className="ds-cardboard has-paper is-lifted"><span>Lifted</span></div>
        </div>
      </Specimen>
      <Specimen label="Coloured paper" meta="--paint: var(--paper-red | yellow | green | blue | purple). Text color: var(--color-on-strong) on red, green, blue and purple; dark ink (--cardboard-ink) on yellow, white and bare. Blue always takes white." note="--paint: a --paper-* token, white ink on the dark ones. Five primaries to start from: any other colour of your own can go in --paint too" wide>
        <div className="ds-row ds-pieces">
          <div className="ds-cardboard"><span>Bare</span></div>
          <div className="ds-cardboard has-paper" style={{ "--paint": "var(--paper-red)", color: "var(--color-on-strong)" } as CSSProperties}><span>Red</span></div>
          <div className="ds-cardboard has-paper" style={{ "--paint": "var(--paper-yellow)" } as CSSProperties}><span>Yellow</span></div>
          <div className="ds-cardboard has-paper" style={{ "--paint": "var(--paper-green)", color: "var(--color-on-strong)" } as CSSProperties}><span>Green</span></div>
          <div className="ds-cardboard has-paper" style={{ "--paint": "var(--paper-blue)", color: "var(--color-on-strong)" } as CSSProperties}><span>Blue</span></div>
          <div className="ds-cardboard has-paper" style={{ "--paint": "var(--paper-purple)", color: "var(--color-on-strong)" } as CSSProperties}><span>Purple</span></div>
        </div>
      </Specimen>
      {/* One card to look at, two groups to read: each keeps its own name and description (aria-label, data-note). */}
      <Specimen label="Cardboard buttons" meta="src/studio/styles/_cardboard.scss. Beside the stage: .toolbar-start and .toolbar-side .icon-button with cardboard-button(8px, $lift: false), width 4.875rem; SaveMenu and HelpButton are components. Play and See: footer.playback-bar holding two .option-menu (.nsc-playback-options, .nsc-see-through), each .icon-button.toggle plus .icon-button.more, with cardboard-split(8px); is-go when stopped, is-primary while playing, is-on when See is on; toggle labels uppercase. Capture view Play: .icon-button.play-button with @include pieces.capture-play (src/capture/_capture.scss), disabled with no pictures." note="beside the stage: back, Save, Help; under it: Play and See; on phones and tablets: the capture view's Play" wide studio>
        <div className="ds-button-groups">
        <div className="ds-rail" role="group" aria-label="Buttons beside the stage" data-note="cardboard-button(): back, Save (the real SaveMenu) and Help, one size, in a column"><div className="toolbar-start">
          <a className="icon-button" href="#cardboard" aria-label="All projects"><ChevronLeft size={30} strokeWidth={3} /></a>
          <div className="toolbar-side">
            <SaveMenu>
              <VideoExportButton />
              <GifExportMenu />
            </SaveMenu>
            <HelpButton />
          </div>
        </div></div>
        <div className="ds-stack" role="group" aria-label="Play and See" data-note="cardboard-split(): each a button joined to its options arrow, one piece; stopped, playing, See on. Below, the capture view's Play: stopped, playing, no pictures yet">
          <PlaybackSpecimen />
          <PlaybackSpecimen playing seeOn />
          <div className="ds-capture-play">
            <button type="button" className="icon-button play-button is-go" aria-label="Play"><Play size={24} fill="currentColor" /></button>
            <button type="button" className="icon-button play-button is-primary" aria-label="Pause"><Pause size={24} fill="currentColor" /></button>
            <button type="button" className="icon-button play-button is-go" aria-label="Play" disabled><Play size={24} fill="currentColor" /></button>
          </div>
        </div>
        </div>
      </Specimen>
      <Specimen label="Cardboard panels" meta="From cardboard-letters.css. .nsc-cardboard-sheet: --sheet-width, --sheet-height (300 x 400 px), --sheet-edge (9px). .nsc-cardboard-word: --size is its height (10rem), --word-pad its side room. Both take --paint, --ink, --tilt, --tilt-max." note="nsc-cardboard-sheet: any size, its surface repeating without a seam; nsc-cardboard-word: a phrase on one card that grows to fit it">
        <div className="ds-cardboard-panels">
          <div className="nsc-cardboard-sheet">Bare</div>
          <div className="nsc-cardboard-sheet" style={{ "--paint": "var(--color-accent)", "--ink": "var(--color-on-strong)" } as CSSProperties}>Sticky note</div>
          <span className="nsc-cardboard-word" style={{ "--paint": "var(--color-go)", "--ink": "var(--color-on-strong)" } as CSSProperties}>Nice!</span>
        </div>
      </Specimen>
    </Section>
  );
}

// Play and See under the stage, closed: stopped, or playing with See on.
function PlaybackSpecimen({ playing = false, seeOn = false }: { playing?: boolean; seeOn?: boolean }) {
  return (
    <PlaybackView isPlaying={playing} loop fps={8} open={false} onPlay={nothing} onToggle={nothing} onSpeed={nothing} onLoop={nothing}>
      <SeeThroughView onion={{ ...DEFAULT_ONION_SKIN, on: seeOn }} open={false} onToggle={nothing} set={nothing} />
    </PlaybackView>
  );
}
