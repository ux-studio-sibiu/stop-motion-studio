import { describe, expect, it, vi } from "vitest";
import { shareOrDownload, type ShareBrowser } from "./share";

// The share sheet where there's one for files, a download where there isn't.

const video = new Blob(["frames"], { type: "video/mp4" });

function browser(parts: Partial<ShareBrowser> = {}): ShareBrowser & { download: ReturnType<typeof vi.fn> } {
  return { download: vi.fn(), ...parts } as ShareBrowser & { download: ReturnType<typeof vi.fn> };
}

describe("shareOrDownload", () => {
  it("opens the share sheet with the file, named and of its kind, where files can be shared", async () => {
    const share = vi.fn(async () => {});
    const here = browser({ canShare: () => true, share });
    expect(await shareOrDownload(video, "Dino walk.mp4", here)).toBe("shared");
    const [{ files }] = share.mock.calls[0] as unknown as [{ files: File[] }];
    expect(files[0].name).toBe("Dino walk.mp4");
    expect(files[0].type).toBe("video/mp4");
    expect(here.download).not.toHaveBeenCalled();
  });

  it("downloads it where there's no share sheet, or it can't take files", async () => {
    const none = browser();
    expect(await shareOrDownload(video, "a.mp4", none)).toBe("downloaded");
    expect(none.download).toHaveBeenCalledWith(video, "a.mp4");

    const noFiles = browser({ canShare: () => false, share: vi.fn() });
    expect(await shareOrDownload(video, "a.mp4", noFiles)).toBe("downloaded");
    expect(noFiles.share).not.toHaveBeenCalled();
  });

  it("does nothing more when the share sheet is closed without picking, and downloads when sharing fails", async () => {
    const closed = browser({ canShare: () => true, share: async () => { throw new DOMException("closed", "AbortError"); } });
    expect(await shareOrDownload(video, "a.mp4", closed)).toBe("cancelled");
    expect(closed.download).not.toHaveBeenCalled();

    const refused = browser({ canShare: () => true, share: async () => { throw new DOMException("not now", "NotAllowedError"); } });
    expect(await shareOrDownload(video, "a.mp4", refused)).toBe("downloaded");
  });
});
