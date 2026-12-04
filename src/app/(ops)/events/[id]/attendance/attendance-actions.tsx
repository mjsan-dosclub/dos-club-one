"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DialogCard } from "@/components/admin/dialog-card";
import { syncZoomAction, type AttState } from "./actions";

type Sync = { meeting_uuid: string; threshold_minutes: number } | null;
const TEMPLATE = "Name,Email,Join Time,Leave Time\nStudent Name,student@example.com,2026-01-01T13:30:00Z,2026-01-01T14:20:00Z\n";

/** The header buttons of Attendance (board 27) and the two dialogs they open (board 27d). */
export function AttendanceActions({ episodeId, sync, hasZoom, zoomReady, exportHref }: { episodeId: number; sync: Sync; hasZoom: boolean; zoomReady: boolean; exportHref: string }) {
  const [dialog, setDialog] = useState<"sync" | "import" | null>(null);
  const close = (o: boolean) => { if (!o) setDialog(null); };
  return (
    <>
      <div className="pe-actions">
        <button type="button" className="one-btn" onClick={() => setDialog("sync")}>Sync from Zoom</button>
        <button type="button" className="one-btn one-btn-ghost" onClick={() => setDialog("import")}>Import report</button>
        <a className="one-btn one-btn-ghost" href={exportHref}>Export CSV</a>
        <button type="button" className="one-btn one-btn-ghost" disabled>Settings</button>
      </div>
      <SyncDialog open={dialog === "sync"} onOpenChange={close} episodeId={episodeId} sync={sync} hasZoom={hasZoom} zoomReady={zoomReady} />
      <ImportDialog open={dialog === "import"} onOpenChange={close} episodeId={episodeId} sync={sync} />
    </>
  );
}

function SyncDialog({ open, onOpenChange, episodeId, sync, hasZoom, zoomReady }: { open: boolean; onOpenChange: (o: boolean) => void; episodeId: number; sync: Sync; hasZoom: boolean; zoomReady: boolean }) {
  const [s, setS] = useState<AttState>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await syncZoomAction(episodeId, {}, fd);
      setS(r);
      if (r.ok) { onOpenChange(false); router.refresh(); }
    });
  };
  const blocked = !hasZoom ? "Link a Zoom meeting to this episode first." : !zoomReady ? "Zoom is not connected yet. The owner must add the Zoom settings." : null;
  return (
    <DialogCard open={open} onOpenChange={onOpenChange} title="Sync from Zoom" className="at-dlg at-dlg-24">
      <form onSubmit={submit} noValidate>
        <div className="at-form">
          <div className="at-field"><label htmlFor="sy-min">Minimum minutes for Present<span className="cf-req" aria-hidden="true"> *</span></label>
            <input id="sy-min" name="threshold_minutes" type="number" min={1} max={1440} className="cf-input" defaultValue={sync?.threshold_minutes ?? 30} required /></div>
          <div className="at-field"><label htmlFor="sy-uuid">Meeting instance UUID<span className="at-opt"> optional</span></label>
            <input id="sy-uuid" name="meeting_uuid" className="cf-input" maxLength={200} defaultValue={sync?.meeting_uuid ?? ""} placeholder="Optional for the first Zoom sync" /></div>
        </div>
        {blocked && <div className="cf-help">{blocked}</div>}
        {s.error && <div role="alert" className="one-error">{s.error}</div>}
        <div className="dc-btns at-btns">
          <button type="submit" className="one-btn" disabled={!!blocked || pending}>{pending ? "Syncing…" : "Sync from Zoom"}</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button>
        </div>
      </form>
    </DialogCard>
  );
}

function ImportDialog({ open, onOpenChange, episodeId, sync }: { open: boolean; onOpenChange: (o: boolean) => void; episodeId: number; sync: Sync }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!(fd.get("file") instanceof File) || !(fd.get("file") as File).size) { setMsg({ error: "Choose a CSV file." }); return; }
    if (!String(fd.get("meeting_uuid") ?? "").trim()) { setMsg({ error: "Enter the meeting instance UUID or a session reference." }); return; }
    setBusy(true); setMsg({});
    try {
      const r = await fetch(`/api/events/${episodeId}/attendance/import`, { method: "POST", body: fd });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(j.error ?? "The report could not be imported.");
      onOpenChange(false);
      router.refresh();
    } catch (x) {
      setMsg({ error: x instanceof Error ? x.message : "The report could not be imported." });
    } finally { setBusy(false); }
  }
  return (
    <DialogCard open={open} onOpenChange={onOpenChange} title="Import a past attendance report" sub="Zoom, Google Meet or Teams." className="at-dlg at-dlg-24 at-dlg-import">
      <form onSubmit={submit} noValidate>
        <div className="at-form">
          <div className="at-field"><label htmlFor="im-src">Report source<span className="cf-req" aria-hidden="true"> *</span></label>
            <select id="im-src" name="provider" className="cf-input" defaultValue="zoom"><option value="zoom">Zoom</option><option value="google_meet">Google Meet</option><option value="teams">Teams</option><option value="other">Other</option></select></div>
          <div className="at-field"><label htmlFor="im-uuid">Meeting instance UUID / CSV session reference<span className="cf-req" aria-hidden="true"> *</span></label>
            <input id="im-uuid" name="meeting_uuid" className="cf-input" maxLength={200} defaultValue={sync?.meeting_uuid ?? ""} placeholder="Required for CSV" /></div>
          <div className="at-field"><label htmlFor="im-file">Attendance CSV<span className="cf-req" aria-hidden="true"> *</span></label>
            <input id="im-file" name="file" type="file" accept=".csv" className="cf-input" /><div className="cf-help">Up to 4 MB.</div></div>
          <div className="at-field"><label htmlFor="im-min">Minimum minutes for Present<span className="cf-req" aria-hidden="true"> *</span></label>
            <input id="im-min" name="threshold_minutes" type="number" min={1} max={1440} className="cf-input" defaultValue={sync?.threshold_minutes ?? 30} /></div>
          <label className="at-check"><input type="checkbox" name="report_complete" /> This is the complete report; registrations without join evidence may be marked Absent.</label>
        </div>
        {msg.error && <div role="alert" className="one-error">{msg.error}</div>}
        <div className="dc-btns at-btns">
          <a className="one-btn one-btn-ghost" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="attendance-import-template.csv">Download import template</a>
          <button type="submit" className="one-btn" disabled={busy}>{busy ? "Importing…" : "Import participant report"}</button>
        </div>
      </form>
    </DialogCard>
  );
}
