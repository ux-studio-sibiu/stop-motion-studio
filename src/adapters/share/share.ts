// Handing a file over (the capture view, step 34): through the device's own share sheet where it
// has one for files (AirDrop, Nearby Share, a chat app, email, Drive), so a video or a backup made
// on a tablet reaches the desktop; a plain download where it hasn't (most desktops).
//
// What the browser offers is passed in (`browser`), so the choice is tested without one.

export type ShareBrowser = {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[]; title?: string }) => Promise<void>;
  download: (blob: Blob, name: string) => void;
};

// "shared", "downloaded", or "cancelled" (the share sheet was closed without picking anything:
// not a failure, nothing to say).
export type Handed = "shared" | "downloaded" | "cancelled";

export async function shareOrDownload(blob: Blob, name: string, browser: ShareBrowser): Promise<Handed> {
  const file = new File([blob], name, { type: blob.type });
  if (browser.share && browser.canShare?.({ files: [file] })) {
    try {
      await browser.share({ files: [file], title: name });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Anything else (not allowed now, too big for the sheet): download it instead.
    }
  }
  browser.download(blob, name);
  return "downloaded";
}
