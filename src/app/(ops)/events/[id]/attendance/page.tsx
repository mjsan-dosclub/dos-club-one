import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDay } from "@/lib/format-time";
import { attendanceReport } from "@/server/event-attendance";
import { getZoom } from "@/server/zoom";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../../ui";
import { RowAdjust, UnmatchedRow, DuplicateRow } from "./row-forms";
import { SourcesPanel } from "./sources-panel";

export const metadata = { title: { absolute: "Attendance · DOS Club One" } };

const fields: FilterField[] = [
  { key: "search", label: "Search attendees", placeholder: "Name, email or college" },
  { key: "college", label: "College", placeholder: "College contains…" },
  { key: "status", label: "Attendance status", options: [["", "All statuses"], ["present", "Present"], ["partial", "Partial"], ["absent", "Absent"], ["not_synced", "Not synced"]] },
  { key: "joined", label: "Joined meeting", options: [["", "All registrations"], ["yes", "Join evidence found"], ["no", "No join evidence"]] },
  { key: "sort", label: "Sort", options: [["", "Newest registration"], ["oldest", "Oldest registration"], ["name", "Name A to Z"], ["name_desc", "Name Z to A"], ["minutes_desc", "Most minutes"], ["minutes_asc", "Fewest minutes"]] },
];
const LABEL: Record<string, string> = { present: "Present", partial: "Partial", absent: "Absent", not_synced: "Not synced" };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export default async function AttendancePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const q = parseQuery(await searchParams);
  let r, error: string | null = null;
  try { r = await attendanceReport(Number(id), q, me); } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again.";
  }
  const exportQuery = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  return (
    <>
      <PageHead title={r ? `Episode ${r.episode.episode_number} · Attendance` : "Attendance"} sub={r?.episode.title ?? ""}>
        <Link className="one-btn one-btn-ghost" href={`/events/${id}/roster`}>Attendees</Link>
        <Link className="one-btn one-btn-ghost" href="/events/past">Past events</Link>
      </PageHead>
      {error && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{error}</div>}
      {r && (
        <>
          <SourcesPanel episodeId={Number(id)} sync={r.sync} hasZoom={!!r.episode.zoom_meeting_id} zoomReady={getZoom().configured()} />
          {r.automatic_sync?.last_error && <p className="one-help">Automatic sync: {r.automatic_sync.last_error} · next attempt {when(r.automatic_sync.next_attempt_at)}</p>}
          <div className="ev-stats">
            {(["present", "partial", "absent", "not_synced"] as const).map((k) => (
              <div className="one-card" key={k}><div className="one-mono one-muted">{LABEL[k]}</div><b className="ev-num">{r.counts[k] ?? 0}</b></div>
            ))}
          </div>
          <FilterBar fields={fields} q={q} action={`/events/${id}/attendance`} />
          <div className="seat-actions" style={{ margin: "12px 0" }}>
            <a className="one-btn one-btn-ghost" href={`/events/${id}/attendance/export${exportQuery ? `?${exportQuery}` : ""}`}>Download filtered attendance CSV</a>
          </div>
          <div className="ops-table" role="table" aria-label="Attendance">
            <div className="ops-row ev-att ops-head" role="row">
              <div role="columnheader">Attendee</div><div role="columnheader">College</div><div role="columnheader">Minutes</div><div role="columnheader">Status</div><div role="columnheader">Adjust</div>
            </div>
            {r.data.length === 0 && <div className="ops-empty" role="row">No registrations match.</div>}
            {r.data.map((s) => (
              <div className="ops-row ev-att" role="row" key={s.registration_id}>
                <div role="cell"><b>{s.full_name}</b><br /><span className="one-muted">{s.email}</span></div>
                <div role="cell">{s.college}</div>
                <div role="cell">{s.duration_estimated ? "≈ " : ""}{s.minutes}<br /><span className="one-muted">{s.sessions} {s.sessions === 1 ? "session" : "sessions"}</span></div>
                <div role="cell"><b>{LABEL[s.status]}</b>{s.override_status && <><br /><span className="one-muted">Adjusted: {s.override_note}</span></>}</div>
                <div role="cell"><RowAdjust episodeId={Number(id)} registrationId={s.registration_id} name={s.full_name} adjusted={!!s.override_status} /></div>
              </div>
            ))}
          </div>
          <Pager page={r} base={`/events/${id}/attendance`} q={q} />

          {r.unmatched.length > 0 && (
            <div className="one-card" style={{ marginTop: 16 }}>
              <h3 style={{ marginTop: 0 }}>Unmatched guests ({r.unmatched.length})</h3>
              <p className="one-help">People in the report who could not be matched to a registration. Link a guest to a registration, or exclude a repeat entry as a duplicate.</p>
              {r.unmatched.map((p) => <UnmatchedRow key={p.id} episodeId={Number(id)} p={p} registrations={r.registration_options} others={r.unmatched.filter((o: { id: string }) => o.id !== p.id)} />)}
            </div>
          )}
          {r.excluded_duplicates.length > 0 && (
            <details className="one-card" style={{ marginTop: 16 }}>
              <summary><b>Excluded duplicate records ({r.excluded_duplicates.length})</b></summary>
              {r.excluded_duplicates.map((p) => <DuplicateRow key={p.id} episodeId={Number(id)} p={p} />)}
            </details>
          )}
          <details className="one-card" style={{ marginTop: 16 }}>
            <summary><b>Attendance audit history</b></summary>
            {r.audit.length === 0 && <p className="one-help">Nothing recorded yet.</p>}
            {r.audit.map((a) => <p key={a.id} className="one-help">{when(a.created_at)} · {a.action} · {a.detail}</p>)}
          </details>
          <p className="one-help" style={{ marginTop: 12 }}>Synced {r.sync ? `${formatDay(new Date(r.sync.synced_at))} from ${r.sync.source.replaceAll("_", " ")}` : "never"}.</p>
        </>
      )}
    </>
  );
}
