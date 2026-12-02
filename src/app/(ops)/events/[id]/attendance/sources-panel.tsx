"use client";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { syncZoomAction, type AttState } from "./actions";

type Sync = { meeting_uuid: string; threshold_minutes: number; source: string; synced_at: string; report_complete: boolean } | null;

/** Attendance sources: import a past report. Syncing straight from Zoom arrives with the Zoom connection (next step). */
export function SourcesPanel({ episodeId, sync, hasZoom, zoomReady }: { episodeId: number; sync: Sync; hasZoom: boolean; zoomReady: boolean }) {
  const [zs, runSync, syncing] = useActionState<AttState, FormData>(syncZoomAction.bind(null, episodeId), {});
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});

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
      setMsg({ ok: "Attendance report imported." });
      router.refresh();
    } catch (x) {
      setMsg({ error: x instanceof Error ? x.message : "The report could not be imported." });
    } finally { setBusy(false); }
  }

  return (
    <details className="one-card" style={{ marginBottom: 16 }} open={!sync}>
      <summary><b>Attendance sources · import and sync</b></summary>
      <p className="one-help">Present means at least the minimum minutes. Partial is 10 minutes up to that. Under 10 minutes, or no sign of joining in a complete report, is Absent. Without a complete report, missing students stay &ldquo;Not synced&rdquo;.</p>
      <form action={runSync} style={{ marginBottom: 10 }}>
        <div className="seat-actions">
          <input type="hidden" name="threshold_minutes" value={sync?.threshold_minutes ?? 30} />
          <input type="hidden" name="meeting_uuid" value={sync?.meeting_uuid ?? ""} />
          <button type="submit" className="one-btn" disabled={!hasZoom || !zoomReady || syncing}>{syncing ? "Syncing…" : "Sync from Zoom"}</button>
          <span className="one-help">{!hasZoom ? "Link a Zoom meeting to this episode first." : !zoomReady ? "Zoom is not connected yet. The owner must add the Zoom settings." : "Pulls the finished session's report from Zoom. Manual links, duplicate decisions and adjustments are kept."}</span>
        </div>
        {zs.error && <div role="alert" className="one-error">{zs.error}</div>}
        {zs.ok && <div role="status" className="one-help">{zs.ok}</div>}
      </form>
      <form onSubmit={submit} noValidate>
        <div className="one-grid-2">
          <div className="one-field"><label htmlFor="provider">Report source</label>
            <select id="provider" name="provider" className="one-input" defaultValue="zoom"><option value="zoom">Zoom CSV</option><option value="google_meet">Google Meet CSV</option><option value="teams">Teams CSV</option><option value="other">Other CSV</option></select></div>
          <div className="one-field"><label htmlFor="threshold_minutes">Minimum minutes for Present</label>
            <input id="threshold_minutes" name="threshold_minutes" type="number" min={1} max={1440} className="one-input" defaultValue={sync?.threshold_minutes ?? 30} /></div>
          <div className="one-field"><label htmlFor="meeting_uuid">Meeting instance UUID or session reference</label>
            <input id="meeting_uuid" name="meeting_uuid" className="one-input" maxLength={200} defaultValue={sync?.meeting_uuid ?? ""} placeholder="e.g. the Zoom instance UUID" /></div>
          <div className="one-field"><label htmlFor="file">Attendance CSV (up to 4 MB)</label>
            <input id="file" name="file" type="file" accept=".csv" className="one-input" /></div>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="report_complete" /> This is the complete report; registrations without join evidence may be marked Absent.</label>
        <p className="one-help">Importing replaces the current session snapshot for this episode. Manual links, duplicate decisions and adjustments are kept.</p>
        {msg.error && <div role="alert" className="one-error">{msg.error}</div>}
        {msg.ok && <div role="status" className="one-help">{msg.ok}</div>}
        <div className="one-actions"><button className="one-btn" type="submit" disabled={busy}>{busy ? "Importing…" : "Import report"}</button></div>
      </form>
    </details>
  );
}
