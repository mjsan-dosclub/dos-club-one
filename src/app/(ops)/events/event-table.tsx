import Link from "next/link";
import type { EventRow } from "@/server/events";
import { dayText, EventBadges } from "./ui";
import { RowActions } from "./row-actions";

export function EventTable({ rows, empty, caption }: { rows: EventRow[]; empty: string; caption: string }) {
  return (
    <div className="ops-table" role="table" aria-label={caption}>
      <div className="ops-row ev-row ops-head" role="row">
        <div role="columnheader">Episode</div><div role="columnheader">Title and presenter</div><div role="columnheader">Date and time (IST)</div><div role="columnheader">Mode</div><div role="columnheader">Registered</div><div role="columnheader">Actions</div>
      </div>
      {rows.length === 0 && <div className="ops-empty" role="row">{empty}</div>}
      {rows.map((e) => (
        <div className="ops-row ev-row" role="row" key={e.id}>
          <div role="cell"><b>#{e.episode_number}</b></div>
          <div role="cell"><b>{e.title}</b><br /><span className="one-muted">{e.presenter_name}</span><div><EventBadges e={e} /></div></div>
          <div role="cell">{dayText(e.event_date)}<br /><span className="one-muted">{e.event_time}</span></div>
          <div role="cell">{e.event_mode}{e.zoom_meeting_id ? <><br /><span className="one-mono one-muted">Zoom {e.zoom_meeting_id}</span></> : null}</div>
          <div role="cell"><Link href={`/events/${e.id}/roster`}>{e.registration_count}</Link></div>
          <div role="cell"><RowActions id={e.id} open={e.is_registration_open !== false} archived={!!e.archived_at} canDelete={e.policy.can_delete} canArchive={e.policy.can_archive} /></div>
        </div>
      ))}
    </div>
  );
}
