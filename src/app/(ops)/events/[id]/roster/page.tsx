import Link from "next/link";
import { notFound } from "next/navigation";
import { FlashNotice } from "@/components/admin/chrome";
import { DatePicker } from "@/components/admin/date-picker";
import { formatClock, formatDay } from "@/lib/format-time";
import { PAGE_SIZES } from "@/lib/pagination";
import { roster, type RosterRow } from "@/server/events";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { noticeText } from "@/lib/notices";
import { AddParticipant } from "../../add-participant";
import { parseQuery } from "../../ui";
import { RosterActions } from "./roster-actions";

export const metadata = { title: { absolute: "Attendees · DOS Club One" } };

// Board 26 (list) and 26b (Filters, Add participant and the confirmations).
const FILTERS: { key: string; label: string; options?: [string, string][]; date?: boolean; placeholder?: string }[] = [
  { key: "college", label: "College", placeholder: "College contains…" },
  { key: "department", label: "Department", placeholder: "Department contains…" },
  { key: "year", label: "Year of study (1st to 4th, Passed Out)", options: [["", "All years"], ...["1", "2", "3", "4", "5", "6"].map((n): [string, string] => [n, `Year ${n}`]), ["Passed Out", "Passed out"]] },
  { key: "member", label: "DOS club membership (Yes or No)", options: [["", "All attendees"], ["Yes", "Members"], ["No", "Non-members"]] },
  { key: "whatsapp", label: "WhatsApp event updates", options: [["", "All preferences"], ["opted_in", "Opted in"], ["declined", "Declined"], ["not_recorded", "Not recorded"], ["withdrawn", "Withdrawn"]] },
  { key: "zoom", label: "Zoom registration", options: [["", "All statuses"], ["zoom_managed", "Registered with Zoom"], ["not_sent", "Not registered"], ["pending", "Pending"], ["failed", "Failed"], ["rate_limited", "Waiting for Zoom limit"]] },
  { key: "from", label: "Registered from (IST)", date: true },
  { key: "to", label: "Registered to (IST)", date: true },
];
const SHORT: Record<string, string> = { college: "College", department: "Department", year: "Year", member: "Membership", whatsapp: "WhatsApp", zoom: "Zoom", from: "From", to: "To" };
const chipText = (key: string, v: string) => {
  const f = FILTERS.find((x) => x.key === key)!;
  return `${SHORT[key]}: ${f.options?.find(([o]) => o === v)?.[1] ?? v}`;
};
const ZOOM: Record<string, [string, string]> = {
  zoom_managed: ["Registered with Zoom", "one-badge-ok"], pending: ["Zoom pending", "one-badge-warn"], failed: ["Zoom failed", "one-badge-danger"],
  rate_limited: ["Waiting for Zoom limit", "one-badge-warn"], not_sent: ["Not registered", "one-badge-muted"],
};
const whatsapp = (s: RosterRow): [string, string] => (s.whatsapp_status === "opted_in" ? ["Opted in", "one-badge-ok"] : s.whatsapp_status === "withdrawn" ? ["Withdrawn", "one-badge-muted"] : ["No", "one-badge-muted"]);
const when = (iso: string | null) => { if (!iso) return "—"; const d = new Date(iso); return `${formatDay(d)}, ${formatClock(d)}`; };

export default async function RosterPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const q = parseQuery(await searchParams);
  let r, error: string | null = null;
  try { r = await roster(Number(id), q, me); } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again.";
  }
  const policy = r?.episode.policy;
  const base = `/events/${id}/roster`;
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...q, ...over }).filter((e): e is [string, string] => !!e[1]));
    return `${base}${p.size ? `?${p}` : ""}`;
  };
  const exportParams = Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page");
  const withKind = (kind?: string) => `/events/${id}/roster/export?${new URLSearchParams(kind ? [...exportParams, ["kind", kind]] : exportParams)}`;
  const active = FILTERS.filter((f) => q[f.key]);
  const oldest = q.sort === "oldest";
  const page = r?.page ?? 1, size = r?.page_size ?? 10, total = r?.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * size + 1, to = Math.min(total, page * size), pages = Math.max(1, Math.ceil(total / size));
  const canZoom = !!r?.episode.zoom_meeting_id && r.episode.event_mode === "Online";
  return (
    <div className="pe-page rs-page">
      <div className="pe-head">
        <div>
          <h1>{r ? `EP ${r.episode.episode_number} · Attendees` : "Attendees"}</h1>
          <div className="one-sub">Application registrations. Meeting attendance is available separately.</div>
        </div>
        {r && (
          <div className="pe-actions">
            {!policy?.archived && <AddParticipant episodeId={Number(id)} />}
            <Link className="one-btn one-btn-ghost" href={href({})}>Refresh</Link>
            <a className="one-btn one-btn-ghost" href={withKind()}>Export CSV</a>
            <a className="one-btn one-btn-ghost" href={withKind("whatsapp")}>Export WhatsApp opt-ins</a>
          </div>
        )}
      </div>
      <FlashNotice text={noticeText(q.notice, q.ep)} dismissHref={base} />
      <div className="rs-note">WhatsApp opt-ins cover this event only. Export the opt-in list for event reminders; a phone number in the full export does not mean permission.</div>

      <form method="get" action={base} className="pe-filters" aria-label="Filters">
        {q.page_size && <input type="hidden" name="page_size" value={q.page_size} />}
        {q.sort && <input type="hidden" name="sort" value={q.sort} />}
        <input name="search" className="pe-search" placeholder="Name, email or phone" defaultValue={q.search ?? ""} aria-label="Search attendees" />
        <details className="pe-pop">
          <summary className="pe-filter-btn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 5h18M6 12h12M10 19h4" /></svg> Filters{active.length > 0 && <span className="pe-count">{active.length}</span>}
          </summary>
          <div className="pe-panel rs-panel">
            <div className="rs-panel-title">Filters</div>
            {FILTERS.map((f) => (
              <div key={f.key} className="rs-field">
                <label className="sr-only" htmlFor={`f-${f.key}`}>{f.label}</label>
                {f.date ? <DatePicker id={`f-${f.key}`} name={f.key} defaultValue={q[f.key] ?? ""} placeholder={f.label} /> : f.options ? (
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
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}

      {r && (
        <>
          <div className="sd-table pe-table">
            <div className="rs-row sd-th"><div>Student</div><div>Phone</div><div>College / department / year</div><div>Registered (IST)</div><div>WhatsApp</div><div>Zoom invitation</div><div /></div>
            {r.data.length === 0 && <div className="sd-empty">{active.length || q.search ? "No registrations match." : "No registrations yet."}</div>}
            {r.data.map((s) => {
              const [zt, zc] = ZOOM[s.zoom_status] ?? ZOOM.not_sent!;
              const [wt, wc] = whatsapp(s);
              const zoomButton = canZoom && s.zoom_status !== "zoom_managed" ? (s.zoom_status === "failed" ? "Retry" : "Register") : null;
              return (
                <div className="rs-row" key={s.registration_id}>
                  <div><b><Link href={`/contacts/${s.student_id}`}>{s.full_name}</Link></b><div className="sd-sub">{s.email}</div></div>
                  <div>{[s.country_code, s.whatsapp_number].filter(Boolean).join(" ")}</div>
                  <div>{s.college}<div className="sd-sub">{[s.department, s.year_of_study].filter(Boolean).join(" · ")}</div></div>
                  <div>{when(s.registered_at)}</div>
                  <div><span className={`one-badge ${wc}`}>{wt}</span></div>
                  <div><span className={`one-badge ${zc}`}>{zt}</span>{s.zoom_error && <div className="sd-sub">{s.zoom_error}</div>}</div>
                  <RosterActions episodeId={r.episode.id} registrationId={s.registration_id} studentId={s.student_id} name={s.full_name ?? "This student"} zoomButton={zoomButton} canWithdraw={s.whatsapp_status === "opted_in"} canRemove={r.episode.policy.can_delete} />
                </div>
              );
            })}
          </div>
          <nav className="pe-foot" aria-label="Pages">
            <span>Per page: {PAGE_SIZES.map((n, i) => <span key={n}>{i > 0 && " · "}{n === size ? <b aria-current="true">{n}</b> : <Link href={href({ page_size: String(n), page: undefined })}>{n}</Link>}</span>)}</span>
            <span>{from}–{to} of {total.toLocaleString("en-IN")} &nbsp; {page > 1 ? <Link href={href({ page: String(page - 1) })} aria-label="Previous page">‹</Link> : <span aria-disabled="true">‹</span>} {page < pages ? <Link href={href({ page: String(page + 1) })} aria-label="Next page">›</Link> : <span aria-disabled="true">›</span>}</span>
          </nav>
          <div className="rs-info">
            <div className="one-notice">
              <div className="one-notice-icon" aria-hidden>i</div>
              <div>
                <b>Zoom sends the personal join link</b>
                <span>Students are registered through the Zoom API. Failed enrolments retry every minute with growing delays. Only active members are ever registered.</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
