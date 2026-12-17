import type { CSSProperties } from "react";

// Stand-ins for photos: plain colours, so nothing needs a picture.
const PHOTOS = ["var(--paper-red)", "var(--paper-yellow)", "var(--paper-green)", "var(--paper-blue)", "var(--paper-purple)"];
export const photo = (index: number): CSSProperties => ({ background: `linear-gradient(135deg, ${PHOTOS[index % PHOTOS.length]}, color-mix(in srgb, ${PHOTOS[index % PHOTOS.length]} 55%, #000))` });
