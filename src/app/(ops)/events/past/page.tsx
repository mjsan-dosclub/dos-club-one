import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { DatePicker } from "@/components/admin/date-picker";
import { PAGE_SIZES } from "@/lib/pagination";
import { noticeText } from "@/lib/notices";
import { requirePageAdmin } from "@/server/page-auth";
import { listEvents, type EventRow } from "@/server/events";
import { HttpError } from "@/server/http";
import { dayText, parseQuery } from "../ui";
import { PastRowMenu } from "./row-menu";

export const metadata = { title: { absolute: "Past events · DOS Club One" } };

// Board 25 (list) and 25b (Filters popover): the Super Admin Past events screen.
const FILTERS: { key: string; label: string; options?: [string, string][]; date?: boolean }[] = [
  { key: "from", label: "Event date from (IST)", date: true },
  { key: "to", label: "Event date to (IST)", date: true },
  { key: "mode", label: "Event mode", options: [["", "All modes"], ["Online", "Online"], ["Offline", "Offline"], ["Hybrid", "Hybrid"]] },
  { key: "type", label: "Event type", options: [["", "All events"], ["real", "Real events"], ["test", "Test events"]] },
  { key: "archive", label: "Archive status", options: [["", "All past events"], ["archived", "Archived"], ["unarchived", "Not archived"]] },
];
const chipText = (key: string, v: string) => {
  const f = FILTERS.find((x) => x.key === key)!;
  const shown = f.options ? (f.options.find(([o]) => o === v)?.[1] ?? v) : v;
  return `${key === "archive" ? "Archive" : f.label.replace(" (IST)", "")}: ${shown}`;
};
const pill = (e: EventRow) => (e.archived_at ? ["Archived", "one-badge-muted"] : e.is_test ? ["Completed", "one-badge-warn"] : ["Completed", "one-badge-ok"]) as [string, string];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  let list, error: string | null = null;
  try { list = await listEvents({ ...q, period: "past" }, me); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...q, ...over }).filter((e): e is [string, string] => !!e[1]));
    return `/events/past${p.size ? `?${p}` : ""}`;
  };
  const active = FILTERS.filter((f) => q[f.key]);
  const oldest = q.sort === "date_asc";
  const exportQ = new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")), period: "past" });
  const page = list?.page ?? 1, size = list?.page_size ?? 10, total = list?.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * size + 1, to = Math.min(total, page * size), pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="pe-page">
      <div className="pe-head">
        <div>
          <h1>Past events</h1>
          <div className="one-sub">Completed workshops, saved registrations and attendance. Past real events cannot be deleted.</div>
        </div>
        <div className="pe-actions">
          <a className="one-btn one-btn-ghost" href={`/events/export?${exportQ}`}>Download filtered events CSV</a>
          <Link className="one-btn" href="/events/new">Add event</Link>
        </div>
      </div>
      <FlashNotice text={noticeText(q.notice, q.ep)} dismissHref="/events/past" />

      <form method="get" action="/events/past" className="pe-filters" aria-label="Filters">
        {q.page_size && <input type="hidden" name="page_size" value={q.page_size} />}
        {q.sort && <input type="hidden" name="sort" value={q.sort} />}
        <input name="search" className="pe-search" placeholder="Episode, title or presenter" defaultValue={q.search ?? ""} aria-label="Search events" />
        <details className="pe-pop">
          <summary className="pe-filter-btn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 5h18M6 12h12M10 19h4" /></svg> Filters{active.length > 0 && <span className="pe-count">{active.length}</span>}
          </summary>
          <div className="pe-panel">
            <div className="pe-grid">
              {FILTERS.map((f) => (
                <div key={f.key}>
                  <label className="pe-label" htmlFor={`f-${f.key}`}>{f.label}<span> optional</span></label>
                  {f.date ? <DatePicker id={`f-${f.key}`} name={f.key} defaultValue={q[f.key] ?? ""} placeholder="dd/mm/yyyy" /> : (
                    <select id={`f-${f.key}`} name={f.key} className="pe-ctl" defaultValue={q[f.key] ?? ""}>{f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                  )}
                </div>
              ))}
            </div>
            <div className="pe-panel-actions">
              <button className="one-btn" type="submit">Apply</button>
              <Link className="one-btn one-btn-link" href="/events/past">Reset</Link>
            </div>
          </div>
        </details>
        <span className="pe-grow" />
        <Link className="pe-sort" href={href({ sort: oldest ? undefined : "date_asc", page: undefined })}>Sort: {oldest ? "Oldest" : "Newest"}</Link>
      </form>
      {(active.length > 0 || q.search) && (
        <div className="pe-chips">
          {active.map((f) => <Link key={f.key} className="pe-chip" href={href({ [f.key]: undefined, page: undefined })} aria-label={`Remove ${chipText(f.key, q[f.key]!)}`}>{chipText(f.key, q[f.key]!)} ×</Link>)}
          <Link className="pe-clear" href="/events/past">Clear all</Link>
        </div>
      )}
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}

      <div className="sd-table pe-table">
        <div className="pe-row sd-th"><div>Episode</div><div>Workshop</div><div>Date / time (IST)</div><div>Registrations</div><div>Status</div><div /></div>
        {list && list.data.length === 0 && <div className="sd-empty">{active.length || q.search ? "No past events match these filters." : "No events here yet."}</div>}
        {list?.data.map((e) => {
          const [label, cls] = pill(e);
          return (
            <div className="pe-row" key={e.id}>
              <div>#{e.episode_number}</div>
              <div><b>{e.title}</b><div className="sd-sub">{e.presenter_name}{e.presenter_name && e.event_mode ? " · " : ""}{e.event_mode}</div></div>
              <div>{dayText(e.event_date)}<div className="sd-sub">{e.event_time?.split("-")[0]?.trim()}</div></div>
              <div>{e.registration_count}</div>
              <div><span className={`one-badge ${cls}`}>{label}</span></div>
              <div className="pe-open"><Link className="one-btn one-btn-ghost" href={`/events/${e.id}/roster`}>Open</Link> <PastRowMenu id={e.id} archived={!!e.archived_at} canArchive={e.policy.can_archive} canDelete={e.policy.can_delete} /></div>
            </div>
          );
        })}
      </div>
      <nav className="pe-foot" aria-label="Pages">
        <span>Per page: {PAGE_SIZES.map((n, i) => <span key={n}>{i > 0 && " · "}{n === size ? <b aria-current="true">{n}</b> : <Link href={href({ page_size: String(n), page: undefined })}>{n}</Link>}</span>)}</span>
        <span>{from}–{to} of {total.toLocaleString("en-IN")} &nbsp; {page > 1 ? <Link href={href({ page: String(page - 1) })} aria-label="Previous page">‹</Link> : <span aria-disabled="true">‹</span>} {page < pages ? <Link href={href({ page: String(page + 1) })} aria-label="Next page">›</Link> : <span aria-disabled="true">›</span>}</span>
      </nav>
    </div>
  );
}
