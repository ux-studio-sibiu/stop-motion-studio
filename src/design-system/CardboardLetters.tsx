"use client";

import { useState, type CSSProperties } from "react";
import { CardboardBurst } from "@/projects/CardboardBurst";
import cutouts from "@/projects/cardboard-letters/cutouts.json";
import "@/projects/cardboard-letters/cardboard-letters.css";
import { Section, Specimen } from "./Specimen";

// The cardboard letters font's demo page, rebuilt at the bottom of the design page with simple
// controls: a click on a letter or card gives it the next paper, and there's no font or base to
// choose. Nothing is saved: a reload starts again.

// The papers a click goes through: bare cardboard, white, then the five --paper-* tokens.
const INK = "var(--cardboard-ink)";
const WHITE = "var(--color-on-strong)";
const LOOKS = [
  { paint: "transparent", ink: INK },
  { paint: "var(--cardboard-paper)", ink: INK },
  { paint: "var(--paper-red)", ink: WHITE },
  { paint: "var(--paper-yellow)", ink: INK },
  { paint: "var(--paper-green)", ink: WHITE },
  { paint: "var(--paper-blue)", ink: WHITE },
  { paint: "var(--paper-purple)", ink: WHITE },
];
const FIRST = [0, 1, 0, 2, 0, 5, 1, 3];   // the alphabet's papers as it starts, over and over

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const SYMBOLS = [
  { name: "pause-o", chars: "⏸⃝", what: "Pause in a circle", code: "U+23F8 U+20DD" },
  { name: "play-o", chars: "▶⃝", what: "Play in a circle", code: "U+25B6 U+20DD" },
  { name: "stop-o", chars: "⏹⃝", what: "Stop in a circle", code: "U+23F9 U+20DD" },
  { name: "pause", chars: "⏸", what: "Pause", code: "U+23F8" },
  { name: "play", chars: "▶", what: "Play", code: "U+25B6" },
  { name: "stop", chars: "⏹", what: "Stop", code: "U+23F9" },
  { name: "record", chars: "⏺", what: "Record", code: "U+23FA" },
  { name: "heart", chars: "♥", what: "Heart", code: "U+2665" },
  { name: "star", chars: "★", what: "Star", code: "U+2605" },
];
// A line of the text in pieces: [words on a card], spaces, a drawn symbol, or a single character.
const PIECES = /\[([^\]]+)\]|(\s+)|([⏸▶⏹]⃝|[⏸▶⏹⏺♥★])️?|./gu;

// Each piece's own lean, -1 to 1: scattered, but the same on the server and in the browser.
const lean = (index: number, seed: number) => (Math.sin((index + 1) * 12.9898 + seed * 78.233) % 1).toFixed(2);
const style = (look: number, index: number, seed = 0) => ({ "--paint": LOOKS[look].paint, "--ink": LOOKS[look].ink, "--tilt": lean(index, seed) }) as CSSProperties;
const tileClass = (chars: string) => {
  const symbol = SYMBOLS.find((item) => item.chars === chars);
  return `nsc-cardboard-letter${symbol ? ` is-symbol symbol-${symbol.name}` : ""}${chars === "M" || chars === "W" ? " is-wide" : ""}`;
};

export function CardboardLetters() {
  const [looks, setLooks] = useState<Readonly<Record<string, number>>>({});   // the papers picked by clicking, by piece
  const [seed, setSeed] = useState(0);   // 0: as it starts; Mix them up picks another
  const [tilt, setTilt] = useState(0);
  const [text, setText] = useState("Hello world");
  const [words, setWords] = useState("Stop motion\nStart");
  const [perLine, setPerLine] = useState(false);

  const lookOf = (key: string, first: number) => looks[key] ?? first;
  const next = (key: string, first: number) => () => setLooks({ ...looks, [key]: (lookOf(key, first) + 1) % LOOKS.length });
  // A letter's paper in the alphabet; a new letter of the text starts with it too.
  const startOf = (chars: string, index: number) => (seed ? Math.floor(Math.abs(Number(lean(index, seed))) * LOOKS.length) : FIRST[index % FIRST.length]);
  const alphabetLook = (chars: string, position: number) => {
    const letter = LETTERS.indexOf(chars);
    const symbol = SYMBOLS.findIndex((item) => item.chars === chars);
    const index = letter >= 0 ? letter : symbol >= 0 ? symbol + 1 : position;
    return lookOf(chars, startOf(chars, index));
  };
  const cards = (perLine ? words.split("\n") : words.split(/\s+/)).map((word) => word.trim()).filter(Boolean);
  const tilted = { "--tilt-max": `${tilt}deg` } as CSSProperties;

  return (
    <Section id="letters" meta="import '@/projects/cardboard-letters/cardboard-letters.css'. A copy of the font project: change that, then npm run sync:cardboard. Never edit the copy." title="Cardboard letters" intro="The cardboard letters font (@/projects/cardboard-letters): real characters on cardboard. Click a letter or a card to give it the next paper.">
      <Specimen label="The alphabet" meta="<span class='nsc-cardboard-letter base-3'>A</span>; bases base-1 to base-10. --size is the tile height (10rem). Add is-wide for M and W, is-cut to cut the letter out of the paper. Give the real word to screen readers (visually-hidden or aria-label) and hide the tiles." note="nsc-cardboard-letter: --paint the paper (none: bare), --ink the letter, --tilt and --tilt-max the lean" wide>
        <div className="ds-letters" style={tilted}>
          <div className="ds-letter-tools">
            <label>Tilt <input type="range" min={0} max={5} step={0.5} value={tilt} onChange={(event) => setTilt(Number(event.target.value))} /> <output>±{tilt}°</output></label>
            <button type="button" className="icon-button" onClick={() => { setSeed(1 + Math.floor(Math.random() * 1000)); setLooks({}); }}>Mix them up</button>
            <button type="button" className="icon-button" onClick={() => { setSeed(0); setLooks({}); setTilt(0); }}>Start again</button>
          </div>
          <div className="ds-cardboard-letters">
            {LETTERS.map((letter, i) => <button key={letter} type="button" className="letter-button" aria-label={`Letter ${letter}: next paper`} onClick={next(letter, startOf(letter, i))}><span className={tileClass(letter)} style={style(alphabetLook(letter, i), i, seed)}>{letter}</span></button>)}
          </div>
        </div>
      </Specimen>

      <Specimen label="Special characters" meta="class is-symbol plus symbol-pause, play, stop, record, heart, star, pause-o, play-o or stop-o, with the character as its text." note="is-symbol and symbol-*: drawn, not typed, so they take the letter's colour; the circled ones stand in for an O" wide>
        <div className="ds-cardboard-letters" style={tilted}>
          {SYMBOLS.map((symbol, i) => (
            <div key={symbol.name} className="ds-special">
              <button type="button" className="letter-button" aria-label={`${symbol.what}: next paper`} onClick={next(symbol.chars, startOf(symbol.chars, i + 1))}><span className={tileClass(symbol.chars)} style={style(alphabetLook(symbol.chars, i), i, seed + 1)}>{symbol.chars}</span></button>
              <code>{symbol.code}</code>
              <button type="button" className="icon-button" aria-label={`Add ${symbol.what} to your text`} onClick={() => setText(text + symbol.chars)}>Add to text</button>
            </div>
          ))}
        </div>
      </Specimen>

      <Specimen label="Write something" meta="One .nsc-cardboard-letter per character; a phrase that belongs together goes on one .nsc-cardboard-word." note="words in square brackets, like [START], go on one card" wide>
        <div className="ds-letters" style={tilted}>
          <textarea className="ds-text" rows={2} spellCheck={false} aria-label="Your text" value={text} onChange={(event) => setText(event.target.value)} />
          {text.split("\n").map((line, row) => (
            <div key={row} className="ds-phrase-line">
              {line.split(/\s+(?![^[\]]*\])/).map((word, column) => (
                <span key={column} className="ds-phrase-word">
                  {Array.from(word.matchAll(PIECES), (match) => {
                    const position = row * 1000 + column * 100 + match.index;
                    const card = match[1]?.toUpperCase();
                    const chars = card ?? match[3] ?? match[0].toUpperCase();
                    if (match[2] || chars === "️" || chars === "⃝") return null;
                    const key = `text:${position}:${chars}`;
                    const first = alphabetLook(chars, position);
                    return <button key={position} type="button" className="letter-button" aria-label={`${chars}: next paper`} onClick={next(key, first)}><span className={card ? "nsc-cardboard-word" : tileClass(chars)} style={style(lookOf(key, first), position, seed + 2)}>{chars}</span></button>;
                  })}
                </span>
              ))}
            </div>
          ))}
        </div>
      </Specimen>

      <Specimen label="Word cards" meta="span.nsc-cardboard-word style --paint and --ink; it stays on one line and grows." note="experimental. nsc-cardboard-word: a whole word on one card that grows to fit it" wide>
        <div className="ds-letters" style={tilted}>
          <div className="ds-letter-tools">
            <textarea className="ds-text" rows={2} spellCheck={false} aria-label="Words for the cards" value={words} onChange={(event) => setWords(event.target.value)} />
            <select aria-label="Cards" value={perLine ? "line" : "word"} onChange={(event) => setPerLine(event.target.value === "line")}>
              <option value="word">One per word</option>
              <option value="line">One per line</option>
            </select>
          </div>
          <div className="ds-cardboard-letters">
            {cards.map((word, i) => <button key={i} type="button" className="letter-button" aria-label={`Card ${word}: next paper`} onClick={next(`card:${i}`, FIRST[(i + 3) % FIRST.length])}><span className="nsc-cardboard-word" style={style(lookOf(`card:${i}`, FIRST[(i + 3) % FIRST.length]), i, seed + 3)}>{word}</span></button>)}
          </div>
        </div>
      </Specimen>

      <Specimen label="Cardboard sheets" meta="div.nsc-cardboard-sheet; content is centred." note="nsc-cardboard-sheet: 300 × 400 px here (--sheet-width, --sheet-height), the surface repeating without a seam" wide>
        <div className="ds-cardboard-letters ds-sheets" style={tilted}>
          {[0, 1, 2].map((first, i) => <button key={i} type="button" className="letter-button" aria-label={`Cardboard sheet ${i + 1}: next paper`} onClick={next(`sheet:${i}`, first)}><span className="nsc-cardboard-sheet" style={style(lookOf(`sheet:${i}`, first), i, seed + 4)} /></button>)}
        </div>
      </Specimen>

      <Specimen label="Bursts" meta="<CardboardBurst width height spikes depth seed paint edge paintInset paintWidth>content</CardboardBurst> from src/projects/CardboardBurst.tsx. width and height set the shape's ratio, the element's CSS width its size. paint: a colour or a list of them, a --paper-* token as var(--paper-red) or any other." note="experimental. burstSvg() (cardboard-shape.js): cardboard cut to any outline, with a ring of paper" wide>
        <div className="ds-bursts">
          <CardboardBurst width={700} height={560} spikes={11} depth={0.3} seed={7} paint="var(--paper-red)"><span className="nsc-cardboard-word" style={style(1, 0)}>WOW</span></CardboardBurst>
          <CardboardBurst width={600} height={480} spikes={14} depth={0.25} seed={3} paint="var(--paper-yellow)"><span className="nsc-cardboard-word" style={style(1, 1)}>POW</span></CardboardBurst>
          <CardboardBurst className="is-small" width={400} height={380} spikes={9} depth={0.32} seed={12} />
        </div>
      </Specimen>

      <Specimen label="Cut-outs" meta="<img src='/cardboard-letters/cutouts/NAME.webp' alt=''>; names and pixel sizes in src/projects/cardboard-letters/cutouts.json. Left out of the offline precache: use them only where being offline does not matter." note="pictures cut from cardboard and coloured paper: public/cardboard-letters/cutouts/ (npm run sync:cardboard)" wide>
        <ul className="ds-cutouts">
          {Object.keys(cutouts).map((name) => (
            <li key={name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/cardboard-letters/cutouts/${name}.webp`} alt="" loading="lazy" />
              {name}
            </li>
          ))}
        </ul>
      </Specimen>
    </Section>
  );
}
