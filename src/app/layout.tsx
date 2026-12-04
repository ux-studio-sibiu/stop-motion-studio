import type { Metadata, Viewport } from "next";
import "@/styles/globals.scss";
import { OfflineSupport } from "@/offline/OfflineSupport";
import { NoZoom } from "./NoZoom";

// The app's font, Nunito, is self-hosted from public/fonts/nunito/ (src/styles/_fonts.scss): no
// request to Google at runtime, while building or while developing.

export const metadata: Metadata = {
  title: "Stop-motion Studio",
  description: "Make stop-motion animations with your webcam, right in the browser.",
};

// Phones and tablets: the page as wide as the screen and never zoomed (pinched or double tapped:
// NoZoom, globals.scss), so it always fits; drawn under a notch too, the pages keeping clear of it
// with env(safe-area-inset-*).
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        {/* The font almost every page needs, fetched straight away instead of once the CSS asks for it. */}
        <link rel="preload" href="/fonts/nunito/nunito-latin.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>{children}<OfflineSupport /><NoZoom /></body>
    </html>
  );
}
