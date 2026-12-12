"use client";

import Link from "next/link";
import { Download, FolderDown, X } from "lucide-react";
import { useState } from "react";
import { exportAllArchives } from "@/adapters/archive/projectArchive";
import { appRepository } from "@/adapters/storage/appRepository";
import { install, useOffline } from "@/offline/serviceWorker";
import { download } from "@/studio/useExport";
import { startOver } from "./demos";
import { StorageMeter } from "./StorageMeter";
import { useModalDialog } from "./useModalDialog";

// The home page's settings, in a modal <dialog> (focus kept inside, Escape or the X closes it): how
// much of this device's storage the studio uses; a backup of every animation in one .zip (Load
// project restores it); whether the studio works offline here (step 32), with the browser's Install
// offer when there is one; at the bottom, Clear browser storage (everything in this browser
// deleted, the demo animations back; asked again first) and the way to the design system page.
export function SettingsDialog({ open, version, animations, onClose }: { open: boolean; version: unknown; animations: number; onClose: () => void }) {
  const dialog = useModalDialog(open);
  const { ready, canInstall } = useOffline();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; problem: boolean } | null>(null);
  const [asking, setAsking] = useState(false);   // Clear browser storage asked: the second press does it

  const backUpAll = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { blob, name, count } = await exportAllArchives(appRepository());
      download(blob, name);
      setNote({ text: `Saved ${count} animation${count === 1 ? "" : "s"}: ${name}`, problem: false });
    } catch (error) {
      console.warn("Backup of all animations failed", error);
      setNote({ text: "The backup couldn't be made. Try again.", problem: true });
    } finally {
      setBusy(false);
    }
  };
  const close = () => { setNote(null); setAsking(false); onClose(); };
  const wipe = async () => {
    setBusy(true);
    try {
      await startOver();   // the page loads again
    } catch (error) {
      console.warn("Starting over failed", error);
      setNote({ text: "Not everything could be deleted. Try again.", problem: true });
      setBusy(false);
      setAsking(false);
    }
  };

  return (
    <dialog ref={dialog} className="nsc-settings-dialog" aria-labelledby="settings-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      {open && (
        <>
          <button type="button" className="icon-button is-small close-button" aria-label="Close" title="Close" onClick={close}><X size={20} /></button>
          <h2 id="settings-title">Settings</h2>
          <StorageMeter version={version} />
          <button type="button" className="icon-button settings-action" onClick={() => void backUpAll()} disabled={busy || animations === 0} aria-busy={busy}
            title="Save every animation in one backup (.zip), to keep or to open on another device"><FolderDown size={18} aria-hidden="true" />{busy ? "Saving…" : "Download all animations"}</button>
          {note && <p className={`settings-note${note.problem ? " is-problem" : ""}`} role="status">{note.text}</p>}
          {ready && <p className="offline-note">The studio is saved on this device: it works without the internet too.</p>}
          {canInstall && <button type="button" className="icon-button settings-action" onClick={() => install()}><Download size={18} aria-hidden="true" />Install for offline use</button>}
          {asking && (
            <div className="start-over" role="group" aria-labelledby="start-over-question">
              <p id="start-over-question">Delete {animations === 1 ? "the animation" : `all ${animations} animations`} in this browser and start again with only the demo animations? This can&apos;t be undone.</p>
              <div className="buttons">
                <button type="button" className="icon-button" onClick={() => setAsking(false)} disabled={busy} autoFocus>Keep them</button>
                <button type="button" className="icon-button is-danger" onClick={() => void wipe()} disabled={busy} aria-busy={busy}>{busy ? "Deleting…" : "Delete everything"}</button>
              </div>
            </div>
          )}
          <div className="settings-links">
            {!asking && <button type="button" className="design-link" onClick={() => setAsking(true)} disabled={busy}
              title="Delete every animation and setting in this browser, and keep only the demo animations">Clear browser storage</button>}
            <Link className="design-link" href="/design">View Design System</Link>
          </div>
        </>
      )}
    </dialog>
  );
}
