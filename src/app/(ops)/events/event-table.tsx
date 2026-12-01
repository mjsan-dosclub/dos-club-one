import Link from "next/link";
import type { EventRow } from "@/server/events";
import { RowActions } from "./row-actions";
import { dayText, EventBadges } from "./ui";

// Same columns as the OSF Past events table: Episode, Workshop, Date / time (IST), Registrations, Status, Actions. Headers sort.
const status = (e: EventRow) => (e.archived_at ? "Archived" : e.policy.past ? "Completed" : e.is_registration_open === false ? "Registration closed" : "Registration open");

function Sort({ label, asc, desc, base, q, current }: { label: string; asc: string; desc: string; base: string; q: Record<string, string | undefined>; current: string }) {
  const next = current === asc ? desc : asc;
  const p = new URLSearchParams(Object.entries({ ...q, sort: next, page: undefined }).filter(([, v]) => v) as [string, string][]);
  const arrow = current === asc ? " ↑" : current === desc ? " ↓" : " ↕";
  return <Link href={`${base}?${p.toString()}`} aria-label={`Sort by ${label}`}>{label}{arrow}</Link>;
}

export function EventTable({ rows, empty, caption, base, q, sort }: { rows: EventRow[]; empty: string; caption: string; base: string; q: Record<string, string | undefined>; sort: string }) {
  const h = (label: string, asc: string, desc: string) => <Sort label={label} asc={asc} desc={desc} base={base} q={q} current={sort} />;
  return (
    <div className="ops-table" role="table" aria-label={caption}>
      <div className="ops-row ev-row ops-head" role="row">
        <div role="columnheader">{h("Episode", "number_asc", "number_desc")}</div>
        <div role="columnheader">{h("Workshop", "title", "title_desc")}</div>
        <div role="columnheader">{h("Date / time (IST)", "date_asc", "date_desc")}</div>
        <div role="columnheader">{h("Registrations", "registrations_asc", "registrations_desc")}</div>
        <div role="columnheader">Status</div>
        <div role="columnheader">Actions</div>
      </div>
      {rows.length === 0 && <div className="ops-empty" role="row">{empty}</div>}
      {rows.map((e) => (
        <div className="ops-row ev-row" role="row" key={e.id}>
          <div role="cell"><b>#{e.episode_number}</b></div>
          <div role="cell"><b>{e.title}</b><br /><span className="one-muted">{e.presenter_name} · {e.event_mode}{e.zoom_meeting_id ? ` · Zoom ${e.zoom_meeting_id}` : ""}</span><div><EventBadges e={e} /></div></div>
          <div role="cell">{dayText(e.event_date)}<br /><span className="one-muted">{e.event_time}</span></div>
          <div role="cell"><Link href={`/events/${e.id}/roster`}>{e.registration_count}</Link></div>
          <div role="cell">{status(e)}</div>
          <div role="cell"><RowActions id={e.id} open={e.is_registration_open !== false} archived={!!e.archived_at} past={e.policy.past} canDelete={e.policy.can_delete} canArchive={e.policy.can_archive} /></div>
        </div>
      ))}
    </div>
  );
}
