import { getZoom } from "@/server/zoom";
import type { attendanceReport } from "@/server/event-attendance";
import { SourcesPanel } from "./sources-panel";

type Report = Awaited<ReturnType<typeof attendanceReport>>;
const LABEL: Record<string, string> = { present: "Present", partial: "Partial", absent: "Absent", not_synced: "Not synced" };
export const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

/** The top of both attendance tabs, as on OSF: import and sync, the last sync line and the four counts. */
export function AttendanceTop({ episodeId, r }: { episodeId: number; r: Report }) {
  return (
    <>
      <SourcesPanel episodeId={episodeId} sync={r.sync} hasZoom={!!r.episode.zoom_meeting_id} zoomReady={getZoom().configured()} />
      <p className="one-help">{r.sync ? `Last attendance sync: ${when(r.sync.synced_at)} · ${r.sync.report_complete ? "Complete report" : "Incomplete report"} · ${r.sync.source.replaceAll("_", " ")}` : "No attendance synced yet."}</p>
      {r.automatic_sync?.last_error && <p className="one-help">Automatic sync: {r.automatic_sync.last_error} · next attempt {when(r.automatic_sync.next_attempt_at)}</p>}
      <div className="ev-stats">
        {(["present", "partial", "absent", "not_synced"] as const).map((k) => (<div className="one-card" key={k}><div className="one-mono one-muted">{LABEL[k]}</div><b className="ev-num">{r.counts[k] ?? 0}</b></div>))}
      </div>
    </>
  );
}
