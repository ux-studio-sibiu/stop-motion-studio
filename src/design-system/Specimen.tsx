"use client";

import { createContext, useContext, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Token } from "./tokens";

// The design system page's own building blocks: a section, a labelled specimen, and a token shown
// with its value. `meta` (data-meta, not shown): how to build the thing, for whoever reads the
// page's code or HTML, an LLM in particular. Kept true to the studio's own code.

// The one section the filters at the top show ("" : all of them). The others are only hidden, so
// what was typed or clicked in them is still there.
export const ShownSection = createContext("");

export function Section({ id, title, intro, meta, children }: { id: string; title: string; intro?: string; meta?: string; children: ReactNode }) {
  const shown = useContext(ShownSection);
  return (
    <section className="ds-section" id={id} hidden={shown !== "" && shown !== id} aria-labelledby={`${id}-title`} data-meta={meta}>
      <h2 className="ds-section-title" id={`${id}-title`}>{title}</h2>
      {intro && <p className="ds-intro">{intro}</p>}
      <div className="ds-specimens">{children}</div>
    </section>
  );
}

// One thing to look at, with its name under it. `wide`: the whole row; `studio`: inside the
// studio's own scope (.nsc-studio), so its styles apply, without the studio's full-screen layout.
export function Specimen({ label, note, meta, wide = false, basis, studio = false, board = false, children }: { label: string; note?: string; meta?: string; wide?: boolean; basis?: string; studio?: boolean; board?: boolean; children: ReactNode }) {
  return (
    <figure className={`ds-specimen${wide ? " is-wide" : ""}${board ? " is-board" : ""}`} style={basis ? ({ "--basis": basis } as CSSProperties) : undefined} data-meta={meta}>
      <div className="ds-stage">{studio ? <div className="nsc-studio is-ready is-specimen">{children}</div> : children}</div>
      <figcaption>
        <span className="ds-label">{label}</span>
        {note && <span className="ds-note">{note}</span>}
      </figcaption>
    </figure>
  );
}

// The device's scheme (light on the server, so the two agree).
const DARK = "(prefers-color-scheme: dark)";
const onSchemeChange = (change: () => void) => {
  const query = matchMedia(DARK);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const useDarkScheme = () => useSyncExternalStore(onSchemeChange, () => matchMedia(DARK).matches, () => false);

// A token as its kind shows it: a colour as a swatch, a text size as text at that size, a shadow
// on a card, a corner, a line, a space or a size as a bar, with its name. Its value and what it's
// for are in a tooltip box, on hover or keyboard focus.
export function TokenSpecimen({ token }: { token: Token }) {
  const value = useDarkScheme() ? token.dark ?? token.light : token.light;
  const v = `var(${token.name})`;
  const look = token.kind === "colour" ? <span className="ds-swatch" style={{ background: v }} /> : {
    Text: <span className="ds-sample" style={token.name.startsWith("--font") ? { fontFamily: v } : { fontSize: v }}>Aa</span>,
    Shadow: <span className="ds-shadow" style={{ boxShadow: v }} />,
    Shape: token.name === "--line-width" ? <span className="ds-length is-line" style={{ height: v }} /> : <span className="ds-length is-corner" style={{ borderTopLeftRadius: v }} />,
  }[token.group as string] ?? <span className="ds-length" style={{ width: `min(${v}, 4rem)` }} />;
  return (
    <div className="ds-token" tabIndex={0} aria-describedby={`tip${token.name}`}>
      {look}
      <code className="ds-name">{token.name}</code>
      <span className="ds-tip" role="tooltip" id={`tip${token.name}`}>
        <code className="ds-value">{value}</code>
        <span className="ds-tip-note">{token.note}</span>
      </span>
    </div>
  );
}
