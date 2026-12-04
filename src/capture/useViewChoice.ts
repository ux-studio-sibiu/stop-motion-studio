"use client";

import { useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";

// Which screen /studio shows (step 34): the full studio, or the capture view, made for taking
// pictures on a phone or a tablet. Touch screens narrower than CAPTURE_BELOW get the capture
// view; everything else the full studio, exactly as before. ?view=capture or ?view=studio picks
// one by hand (a sideways iPad Pro, a touch laptop, a test).

export type View = "studio" | "capture";
export const CAPTURE_BELOW = 1300;   // px wide
const TOUCH_AND_SMALL = `(pointer: coarse) and (max-width: ${CAPTURE_BELOW - 0.02}px)`;

const subscribe = (onChange: () => void) => {
  const query = matchMedia(TOUCH_AND_SMALL);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const touchAndSmall = () => matchMedia(TOUCH_AND_SMALL).matches;

// null while it can't be known yet (the page as built, before the browser has it): nothing is
// shown then, so neither screen flashes up first.
export function useViewChoice(): View | null {
  const asked = useSearchParams().get("view");
  const small = useSyncExternalStore(subscribe, touchAndSmall, () => null);
  if (small === null) return null;   // in the browser only, so the page as built and the first render agree
  if (asked === "capture" || asked === "studio") return asked;
  return small ? "capture" : "studio";
}
