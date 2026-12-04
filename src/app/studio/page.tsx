"use client";

import { Suspense } from "react";
import { CaptureView } from "@/capture/CaptureView";
import { useViewChoice } from "@/capture/useViewChoice";
import { Studio } from "@/studio/Studio";

// The studio's page. The full studio on a computer and a large tablet; the capture view (step 34)
// on touch screens narrower than 1300 px (useViewChoice). Both open the same animation (?project=),
// read with useSearchParams, which needs a Suspense boundary or the static export fails.
export default function StudioPage() {
  return (
    <Suspense fallback={null}>
      <Screen />
    </Suspense>
  );
}

function Screen() {
  const view = useViewChoice();
  if (view === null) return null;
  return view === "capture" ? <CaptureView /> : <Studio />;
}
