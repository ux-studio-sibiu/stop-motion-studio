"use client";

import { Section, Specimen, TokenSpecimen } from "./Specimen";
import { TOKEN_GROUPS, tokensIn } from "./tokens";

export function TokensSection() {
  return (
    <Section id="tokens" meta="Defined in src/styles/globals.scss (:root: sizes, spacing, radius, shadow, --paper-*, --text-*) and src/styles/_colours.scss (light-colours, dark-colours mixins: --color-*). Dark follows prefers-color-scheme. Home, the capture view and paper on cardboard stay light (@include light-colours). Spacing: --space-1 to 4. Text: --text-small, body, title, heading. --color-accent is capture only; --color-go is play, on and selected; --color-danger is deleting; --color-focus is keyboard focus and drop targets." title="Tokens" intro="Every design token in globals.scss and _colours.scss (src/design-system/tokens.ts), by family. Hover or focus one for its value and what it's for.">
      <Specimen label="All tokens" note="light or dark, whichever the device shows" wide board>
        <div className="ds-token-board">
          {TOKEN_GROUPS.map((group) => (
            <div key={group} className="ds-token-group" role="group" aria-label={`${group} tokens`}>
              <h3>{group}</h3>
              {tokensIn(group).map((token) => <TokenSpecimen key={token.name} token={token} />)}
            </div>
          ))}
        </div>
      </Specimen>
    </Section>
  );
}
