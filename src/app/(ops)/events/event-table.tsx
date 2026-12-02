import Link from "next/link";
import { DataTable, type Column, type Query } from "@/components/admin/data-table";
import type { EventRow } from "@/server/events";
import { RowActions } from "./row-actions";
import { dayText, EventBadges } from "./ui";

// Same columns as the OSF Past events table: Episode, Workshop, Date / time (IST), Registrations, Status, Actions (DC-047).
const status = (e: EventRow) => (e.archived_at ? "Archived" : e.policy.past ? "Completed" : e.is_registration_open === false ? "Registration closed" : "Registration open");

export function EventTable({ rows, empty, caption, base, q, sort, startIndex = 0 }: { rows: EventRow[]; empty: string; caption: string; base: string; q: Query; sort: string; startIndex?: number }) {
  const columns: Column<EventRow>[] = [
    { header: "Episode", width: "0.7fr", sort: { asc: "number_asc", desc: "number_desc" }, render: (e) => <b>#{e.episode_number}</b> },
    { header: "Workshop", width: "2.6fr", sort: { asc: "title", desc: "title_desc" }, render: (e) => (<><b>{e.title}</b><div className="one-muted dt-sub">{e.presenter_name} · {e.event_mode}{e.zoom_meeting_id ? ` · Zoom ${e.zoom_meeting_id}` : ""}</div><div><EventBadges e={e} /></div></>) },
    { header: "Date / time (IST)", width: "1.3fr", sort: { asc: "date_asc", desc: "date_desc" }, render: (e) => (<>{dayText(e.event_date)}<div className="one-muted dt-sub">{e.event_time}</div></>) },
    { header: "Registrations", width: "1fr", sort: { asc: "registrations_asc", desc: "registrations_desc" }, render: (e) => <Link href={`/events/${e.id}/roster`}>{e.registration_count}</Link> },
    { header: "Status", width: "1fr", render: (e) => status(e) },
    { header: "Actions", width: "2.4fr", render: (e) => <RowActions id={e.id} open={e.is_registration_open !== false} archived={!!e.archived_at} past={e.policy.past} canDelete={e.policy.can_delete} canArchive={e.policy.can_archive} /> },
  ];
  return <DataTable columns={columns} rows={rows} getKey={(e) => e.id} startIndex={startIndex} caption={caption} empty={empty} base={base} q={q} sort={sort} />;
}
