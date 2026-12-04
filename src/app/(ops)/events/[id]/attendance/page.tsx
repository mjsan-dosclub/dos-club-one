import Link from "next/link";
import { notFound } from "next/navigation";
import { formatClock, formatDay } from "@/lib/format-time";
import { PAGE_SIZES } from "@/lib/pagination";
import { attendanceReport } from "@/server/event-attendance";
import { getZoom } from "@/server/zoom";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { parseQuery } from "../../ui";
import { AttendanceActions } from "./attendance-actions";
import { DuplicateCard, ReviewCard, RowAdjust } from "./row-forms";

export const metadata = { title: { absolute: "Attendance · DOS Club One" } };

// Boards 27 (list), 27b (Adjust), 27c (Needs review, Duplicates, Audit history) and 27d (Sync and Import).
const FILTERS: { key: string; label: string; options?: [string, string][]; placeholder?: string }[] = [
  { key: "college", label: "College", placeholder: "College contains…" },
  { key: "status", label: "Attendance status", options: [["", "All statuses"], ["present", "Present"], ["partial", "Partial"], ["absent", "Absent"], ["not_synced", "Not synced"]] },
  { key: "joined", label: "Joined meeting", options: [["", "All registrations"], ["yes", "Yes"], ["no", "No"]] },
];
const SHORT: Record<string, string> = { college: "College", status: "Status", joined: "Joined" };
const chipText = (key: string, v: string) => `${SHORT[key]}: ${FILTERS.find((x) => x.key === key)!.options?.find(([o]) => o === v)?.[1] ?? v}`;
const PILL: Record<string, [string, string]> = { present: ["Present", "one-badge-ok"], partial: ["Partial", "one-badge-warn"], absent: ["Absent", "one-badge-danger"], not_synced: ["Not synced", "one-badge-muted"] };
const when = (iso: string | null) => { if (!iso) return "—"; const d = new Date(iso); return `${formatDay(d)}, ${formatClock(d)}`; };
const TABS = [["attendees", "Attendees"], ["review", "Needs review"], ["duplicates", "Duplicates"], ["audit", "Audit history"]] as const;

export default async function AttendancePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const sp = await searchParams;
  const q = parseQuery(sp);
  const tab = TABS.find(([k]) => k === sp.tab)?.[0] ?? "attendees";
  let r: Awaited<ReturnType<typeof attendanceReport>> | undefined, error: string | null = null;
  try { r = await attendanceReport(Number(id), q, me); } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again.";
  }
  const base = `/events/${id}/attendance`;
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...q, ...over }).filter((e): e is [string, string] => !!e[1]));
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const exportQuery = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page"));
  const exportHref = `${base}/export${exportQuery.size ? `?${exportQuery}` : ""}`;
  const active = FILTERS.filter((f) => q[f.key]);
  const oldest = q.sort === "oldest";
  const page = r?.page ?? 1, size = r?.page_size ?? 10, total = r?.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * size + 1, to = Math.min(total, page * size), pages = Math.max(1, Math.ceil(total / size));
  const c = r?.counts ?? {};
  const registered = Object.values(c).reduce((a, n) => a + n, 0);
  const counts: Record<string, number | null> = { attendees: registered, review: r?.unmatched.length ?? 0, duplicates: r?.excluded_duplicates.length ?? 0, audit: null };
  const originalOf = (dupOf: string | null) => r?.participant_options.find((o) => o.id === dupOf)?.name || "another record";
  return (
    <div className="pe-page at-page">
      <div className="pe-head">
        <div>
          <h1>{r ? `Episode ${r.episode.episode_number} · Attendance` : "Attendance"}</h1>
          <div className="one-sub">{r ? [r.episode.title, r.sync ? `Present at ${r.sync.threshold_minutes} minutes or more` : "No attendance synced yet"].filter(Boolean).join(" · ") : ""}</div>
        </div>
        {r && <AttendanceActions episodeId={Number(id)} sync={r.sync} hasZoom={!!r.episode.zoom_meeting_id} zoomReady={getZoom().configured()} exportHref={exportHref} />}
      </div>
      {error && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{error}</div>}
      {r?.automatic_sync?.last_error && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>Automatic sync: {r.automatic_sync.last_error} · next attempt {when(r.automatic_sync.next_attempt_at)}</div>}
      {r && (
        <>
          <div className="at-tiles">
            {([["Registered", registered], ["Present", c.present ?? 0], ["Partial", c.partial ?? 0], ["Absent", c.absent ?? 0], ["Not synced", c.not_synced ?? 0]] as const).map(([k, v]) => (
              <div className="one-card at-tile" key={k}><div className="one-eyebrow">{k}</div><div className="at-num">{v.toLocaleString("en-IN")}</div></div>
            ))}
          </div>
          <nav className="at-tabs" aria-label="Attendance sections">
            {TABS.map(([k, label]) => (
              <Link key={k} className={`at-tab${k === tab ? " at-tab-on" : ""}`} href={k === "attendees" ? base : `${base}?tab=${k}`} aria-current={k === tab ? "page" : undefined}>
                {label}{counts[k] !== null ? ` (${counts[k]!.toLocaleString("en-IN")})` : ""}
              </Link>
            ))}
          </nav>

          {tab === "attendees" && (
            <>
              <form method="get" action={base} className="pe-filters" aria-label="Filters">
                {q.page_size && <input type="hidden" name="page_size" value={q.page_size} />}
                {q.sort && <input type="hidden" name="sort" value={q.sort} />}
                <input name="search" className="pe-search" placeholder="Search by name or email" defaultValue={q.search ?? ""} aria-label="Search attendees" />
                <details className="pe-pop">
                  <summary className="pe-filter-btn">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 5h18M6 12h12M10 19h4" /></svg> Filters{active.length > 0 && <span className="pe-count">{active.length}</span>}
                  </summary>
                  <div className="pe-panel rs-panel">
                    <div className="rs-panel-title">Filters</div>
                    {FILTERS.map((f) => (
                      <div key={f.key} className="rs-field">
                        <label className="sr-only" htmlFor={`f-${f.key}`}>{f.label}</label>
                        {f.options ? (
                          <select id={`f-${f.key}`} name={f.key} className="pe-ctl" defaultValue={q[f.key] ?? ""} aria-label={f.label}>{f.options.map(([v, l], i) => <option key={v} value={v}>{i === 0 ? f.label : l}</option>)}</select>
                        ) : <input id={`f-${f.key}`} name={f.key} className="pe-ctl" placeholder={f.label} defaultValue={q[f.key] ?? ""} />}
                      </div>
                    ))}
                    <div className="pe-panel-actions rs-panel-actions">
                      <button className="one-btn" type="submit">Apply</button>
                      <Link className="one-btn one-btn-link" href={base}>Reset</Link>
                    </div>
                  </div>
                </details>
                <span className="pe-grow" />
                <Link className="pe-sort" href={href({ sort: oldest ? undefined : "oldest", page: undefined })}>Sort: {oldest ? "Oldest" : "Newest"}</Link>
              </form>
              {(active.length > 0 || q.search) && (
                <div className="pe-chips">
                  {active.map((f) => <Link key={f.key} className="pe-chip" href={href({ [f.key]: undefined, page: undefined })} aria-label={`Remove ${chipText(f.key, q[f.key]!)}`}>{chipText(f.key, q[f.key]!)} ×</Link>)}
                  <Link className="pe-clear" href={base}>Clear all</Link>
                </div>
              )}
              <div className="sd-table pe-table">
                <div className="at-row sd-th"><div>Attendee</div><div>Registered (IST)</div><div>Joined</div><div>Attendance</div><div>Minutes</div><div /></div>
                {r.data.length === 0 && <div className="sd-empty">{active.length || q.search ? "No registrations match." : "No registrations yet."}</div>}
                {r.data.map((s) => {
                  const [pt, pc] = PILL[s.status]!;
                  return (
                    <div className="at-row" key={s.registration_id}>
                      <div><b><Link href={`/contacts/${s.student_id}`}>{s.full_name}</Link></b><div className="sd-sub">{s.college}</div></div>
                      <div>{when(s.registered_at)}</div>
                      <div>{s.joined ? "Yes" : "No"}</div>
                      <div><span className={`one-badge ${pc}`}>{pt}</span>{s.override_status && <div className="sd-sub">Adjusted: {s.override_note}</div>}</div>
                      <div>{s.duration_estimated ? "≈ " : ""}{s.minutes}</div>
                      <div><RowAdjust episodeId={Number(id)} episodeNumber={r.episode.episode_number} registrationId={s.registration_id} name={s.full_name} adjusted={!!s.override_status} /></div>
                    </div>
                  );
                })}
              </div>
              <nav className="pe-foot" aria-label="Pages">
                <span>Per page: {PAGE_SIZES.map((n, i) => <span key={n}>{i > 0 && " · "}{n === size ? <b aria-current="true">{n}</b> : <Link href={href({ page_size: String(n), page: undefined })}>{n}</Link>}</span>)}</span>
                <span>{from}–{to} of {total.toLocaleString("en-IN")} &nbsp; {page > 1 ? <Link href={href({ page: String(page - 1) })} aria-label="Previous page">‹</Link> : <span aria-disabled="true">‹</span>} {page < pages ? <Link href={href({ page: String(page + 1) })} aria-label="Next page">›</Link> : <span aria-disabled="true">›</span>}</span>
              </nav>
            </>
          )}

          {tab === "review" && (
            <>
              {r.unmatched.length === 0 && <div className="sd-table"><div className="sd-empty">Nothing needs review. Every person in the report is matched to a registration.</div></div>}
              {r.unmatched.map((p) => <ReviewCard key={p.id} episodeId={Number(id)} p={p} registrations={r.registration_options} others={r.unmatched.filter((o) => o.id !== p.id)} />)}
            </>
          )}

          {tab === "duplicates" && (
            <>
              {r.excluded_duplicates.length === 0 && <div className="sd-table"><div className="sd-empty">No records are excluded as duplicates.</div></div>}
              {r.excluded_duplicates.map((p) => <DuplicateCard key={p.id} episodeId={Number(id)} p={p} original={originalOf(p.duplicate_of)} />)}
            </>
          )}

          {tab === "audit" && (
            <div className="one-card at-card at-card-sm">
              {r.audit.length === 0 ? <div className="at-audit">Nothing recorded yet.</div> : <div className="at-audit">{r.audit.map((a) => <div key={a.id}>{when(a.created_at)} · {a.detail}</div>)}</div>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
