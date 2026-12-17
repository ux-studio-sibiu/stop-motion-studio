"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { CardboardBurst } from "@/projects/CardboardBurst";
import { CardboardLetters } from "./CardboardLetters";
import { ShownSection } from "./Specimen";
import { TokensSection } from "./TokensSection";
import { CardboardSection } from "./CardboardSection";
import { ControlsSection } from "./ControlsSection";
import { PanelSection } from "./PanelSection";
import { ObjectsSection } from "./ObjectsSection";
import { StageSection } from "./StageSection";
import { TimelineSection } from "./TimelineSection";
import { BarsSection } from "./BarsSection";
import { ProjectsSection } from "./ProjectsSection";
// The studio's own styles, so every specimen looks exactly as it does in the studio.
import "@/studio/studio.scss";
import "@/features/camera/_camera.scss";
import "@/features/picture/_picture.scss";
import "@/features/onion-skin/_onion-skin.scss";
import "@/features/objects/_objects.scss";
import "@/features/draw/_draw.scss";
import "@/projects/projects.scss";
import "./_design.scss";

// The design system page (Part 8b, D1): every UI element the studio uses, as a gallery to look at,
// with nothing that does anything. Stand-alone: it uses no store, storage or camera. Specimens are
// the real components where those take only props (the side panel, swatches, tiles, the settings
// of each kind of object), and otherwise the same markup and class names as the component, so
// every style is the studio's own. Sections are placed by hand, one after another, each in its own file: moving or
// adding a specimen is moving or adding a line.

// The filters at the top: one section at a time, named in the address (/design#stage), so a reload
// or a shared link keeps it.
const SECTIONS = [["tokens", "Tokens"], ["cardboard", "Cardboard"], ["controls", "Controls"], ["panel", "Side panel"], ["objects", "Objects"], ["stage", "Stage"], ["timeline", "Timeline"], ["bars", "Bars and menus"], ["projects", "Projects"], ["letters", "Cardboard letters"]] as const;
const onHash = (change: () => void) => {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
};
const hashSection = () => SECTIONS.find(([id]) => `#${id}` === window.location.hash)?.[0] ?? "";
function showAll() {
  window.history.pushState(null, "", window.location.pathname + window.location.search);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function DesignPage() {
  const shown = useSyncExternalStore(onHash, hashSection, () => "");
  useEffect(() => { if (shown) document.getElementById(shown)?.scrollIntoView(); }, [shown]);
  // The filter bar turns yellow once it sticks to the top (is-stuck).
  const contents = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const check = () => setStuck(window.scrollY > 0 && (contents.current?.getBoundingClientRect().top ?? 1) <= 0);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  return (
    <ShownSection.Provider value={shown}>
    <main className="nsc-design" data-meta="Stop-motion Studio design system. How to build with it: Next.js, React, TypeScript, SCSS. Controls are global or SCSS classes, not wrapper components. Global (src/styles, loaded everywhere): tokens, .icon-button, .big-button, range, select, checkbox, radio. Studio-only styles are scoped under .nsc-studio (src/studio/studio.scss and src/features/*/_*.scss). Class naming: nsc- on a component's root only, no BEM __ or --, variants as plain classes, state as is-*. Use tokens, not hex values. Text on blue is always white. Icons are lucide-react. Every icon-only control needs an aria-label. Touch targets at least var(--hit). Few words: children read slowly. Classes starting ds- belong to this page only: never copy them into the product.">
      <header className="ds-masthead">
        {/* The page's own title in cardboard letters, cut from the big piece as the home page's is (Cardboard, cardboard-letter-tile): CARDBOARD a few colours, a few laid a little crooked (--tilt); DESIGN SYSTEM in blue with white letters, on one card that grows to fit it (nsc-cardboard-word). */}
        <h1>
          <span className="visually-hidden">Cardboard craft design system</span>
          <span className="ds-letter-word is-smaller" aria-hidden="true">
            <span className="nsc-cardboard-letter">C</span>
            <span className="nsc-cardboard-letter" style={{ "--paint": "var(--paper-yellow)", "--tilt": -0.6 } as CSSProperties}>A</span>
            <span className="nsc-cardboard-letter">R</span>
            <span className="nsc-cardboard-letter" style={{ "--paint": "var(--cardboard-paper)" } as CSSProperties}>D</span>
            <span className="nsc-cardboard-letter">B</span>
            <span className="nsc-cardboard-letter" style={{ "--paint": "var(--paper-red)", "--ink": "#fff", "--tilt": 0.5 } as CSSProperties}>O</span>
            <span className="nsc-cardboard-letter">A</span>
            <span className="nsc-cardboard-letter">R</span>
            <span className="nsc-cardboard-letter" style={{ "--paint": "var(--paper-blue)", "--ink": "#fff" } as CSSProperties}>D</span>
          </span>
          {/* CRAFT is lettered straight onto a burst, with no card or tiles of its own. */}
          <span className="ds-title-row" aria-hidden="true">
            <img className="title-monster" src="/cardboard-letters/cutouts/monster.webp" alt="" />
            <span className="ds-title-burst">
              <CardboardBurst width={700} height={460} spikes={11} depth={0.25} seed={7} paint="var(--paper-yellow)"><span className="burst-word">CRAFT</span></CardboardBurst>
            </span>
            <img className="title-rocket" src="/cardboard-letters/cutouts/rocket-red.webp" alt="" />
          </span>
          <span className="nsc-cardboard-word" style={{ "--paint": "var(--paper-blue)", "--ink": "#fff" } as CSSProperties} aria-hidden="true">DESIGN SYSTEM</span>
        </h1>
      </header>

      <nav ref={contents} className={`ds-contents${stuck ? " is-stuck" : ""}`} aria-label="Sections">
        {SECTIONS.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={shown === id ? "true" : undefined}>{name}</a>)}
        {shown && <button type="button" className="ds-clear" onClick={showAll}><X size={16} aria-hidden="true" />Clear</button>}
      </nav>

      <TokensSection />
      <CardboardSection />
      <ControlsSection />
      <PanelSection />
      <ObjectsSection />
      <StageSection />
      <TimelineSection />
      <BarsSection />
      <ProjectsSection />
      <CardboardLetters />
    </main>
    </ShownSection.Provider>
  );
}
