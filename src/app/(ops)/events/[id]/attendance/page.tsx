import { notFound } from "next/navigation";
import { Breadcrumb, EventTabs } from "@/components/admin/chrome";
import { DataTable, PersonCell, type Column } from "@/components/admin/data-table";
import { attendanceReport, type AttendanceRow } from "@/server/event-attendance";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { getZoom } from "@/server/zoom";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../../ui";
import { RowAdjust } from "./row-forms";
import { SourcesPanel } from "./sources-panel";

export const metadata = { title: { absolute: "Meeting attendance · DOS Club One" } };

const fields: FilterField[] = [
  { key: "search", label: "Search attendees", placeholder: "Name, email or college" },
  { key: "college", label: "College", placeholder: "College contains…" },
  { key: "status", label: "Attendance status", options: [["", "All statuses"], ["present", "Present"], ["partial", "Partial"], ["absent", "Absent"], ["not_synced", "Not synced"]] },
  { key: "joined", label: "Joined meeting", options: [["", "All registrations"], ["yes", "Join evidence found"], ["no", "No join evidence"]] },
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
  const exportHref = `/events/${id}/attendance/export${exportQuery ? `?${exportQuery}` : ""}`;
  const columns: Column<AttendanceRow>[] = [
    { header: "Attendee", width: "2.2fr", sort: { asc: "name", desc: "name_desc" }, render: (s) => <PersonCell name={s.full_name} href={`/contacts/${s.student_id}`} sub={<>{s.email}{s.college ? <><br />{s.college}</> : null}</>} /> },
    { header: "Registered (IST)", width: "1.3fr", sort: { asc: "oldest", desc: "newest" }, render: (s) => (s.registered_at ? when(s.registered_at) : "—") },
    { header: "Joined", width: "0.9fr", sort: { asc: "joined_asc", desc: "joined_desc" }, render: (s) => (s.joined ? "Yes" : "No evidence") },
    { header: "Attendance", width: "1.3fr", sort: { asc: "status_asc", desc: "status_desc" }, render: (s) => (<b>{LABEL[s.status]}{s.override_status && <span className="one-muted dt-sub" style={{ fontWeight: 400 }}><br />Adjusted: {s.override_note}</span>}</b>) },
    { header: "Minutes", width: "0.8fr", sort: { asc: "minutes_asc", desc: "minutes_desc" }, render: (s) => `${s.duration_estimated ? "≈ " : ""}${s.minutes}` },
    { header: "Sessions", width: "0.8fr", sort: { asc: "sessions_asc", desc: "sessions_desc" }, render: (s) => s.sessions },
    { header: "Action", width: "1.6fr", render: (s) => <RowAdjust episodeId={Number(id)} registrationId={s.registration_id} name={s.full_name} adjusted={!!s.override_status} /> },
  ];
  return (
    <>
      <Breadcrumb items={[["Past events", "/events/past"], ["Meeting attendance"]]} />
      <PageHead title={r ? `Episode ${r.episode.episode_number} · Meeting attendance` : "Meeting attendance"} sub={r?.episode.title ?? ""} />
      <EventTabs id={id} active="attendance" reviewCount={r?.unmatched.length ?? 0} />
      {error && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{error}</div>}
      {r && (
        <>
          <SourcesPanel episodeId={Number(id)} sync={r.sync} hasZoom={!!r.episode.zoom_meeting_id} zoomReady={getZoom().configured()} />
          <p className="one-help">{r.sync ? `Last attendance sync: ${when(r.sync.synced_at)} · ${r.sync.report_complete ? "Complete report" : "Incomplete report"} · ${r.sync.source.replaceAll("_", " ")}` : "No attendance synced yet."}</p>
          {r.automatic_sync?.last_error && <p className="one-help">Automatic sync: {r.automatic_sync.last_error} · next attempt {when(r.automatic_sync.next_attempt_at)}</p>}
          <div className="ev-stats">
            {(["present", "partial", "absent", "not_synced"] as const).map((k) => (<div className="one-card" key={k}><div className="one-mono one-muted">{LABEL[k]}</div><b className="ev-num">{r.counts[k] ?? 0}</b></div>))}
          </div>
          <h2 style={{ margin: "16px 0 4px" }}>Registered attendees</h2>
          <p className="one-help" style={{ marginBottom: 10 }}>Select a column heading to sort. Summary counts above include all attendees.</p>
          <FilterBar fields={fields} q={q} action={`/events/${id}/attendance`} exportHref={exportHref} />
          <DataTable columns={columns} rows={r.data} getKey={(s) => s.registration_id} startIndex={(r.page - 1) * r.page_size} caption="Attendance" empty="No registrations match." base={`/events/${id}/attendance`} q={q} sort={q.sort ?? "newest"} />
          <Pager page={r} base={`/events/${id}/attendance`} q={q} />
          <details className="one-card" style={{ marginTop: 16 }}>
            <summary><b>Attendance audit history</b></summary>
            {r.audit.length === 0 && <p className="one-help">Nothing recorded yet.</p>}
            {r.audit.map((a) => <p key={a.id} className="one-help">{when(a.created_at)} · {a.action} · {a.detail}</p>)}
          </details>
        </>
      )}
    </>
  );
}
