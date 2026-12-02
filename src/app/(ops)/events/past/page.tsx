import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { noticeText } from "@/lib/notices";
import { requirePageAdmin } from "@/server/page-auth";
import { listEvents } from "@/server/events";
import { HttpError } from "@/server/http";
import { EventTable } from "../event-table";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../ui";

export const metadata = { title: { absolute: "Past events · DOS Club One" } };

const fields: FilterField[] = [
  { key: "search", label: "Search events", placeholder: "Episode, title or presenter" },
  { key: "from", label: "Event date from (IST)", type: "date" },
  { key: "to", label: "Event date to (IST)", type: "date" },
  { key: "mode", label: "Event mode", options: [["", "All modes"], ["Online", "Online"], ["Offline", "Offline"], ["Hybrid", "Hybrid"]] },
  { key: "type", label: "Event type", options: [["", "All events"], ["real", "Real events"], ["test", "Test events"]] },
  { key: "archive", label: "Archive status", options: [["", "All past events"], ["archived", "Archived"], ["unarchived", "Not archived"]] },
];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  let list, error: string | null = null;
  try { list = await listEvents({ ...q, period: "past" }, me); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  return (
    <>
      <PageHead title="Past events" sub="Completed sessions, saved registrations and attendance.">
        <Link className="one-btn one-btn-ghost" href="/events">Events</Link>
        <Link className="one-btn one-btn-ghost" href="/events/trash">Event trash</Link>
      </PageHead>
      <FlashNotice text={noticeText(q.notice, q.ep)} dismissHref="/events/past" />
      <FilterBar fields={fields} q={q} action="/events/past" exportHref={`/events/export?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")), period: "past" }).toString()}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div style={{ marginTop: 16 }}>
        <EventTable rows={list?.data ?? []} caption="Past events" empty="No events here yet." base="/events/past" q={q} sort={q.sort ?? "date_desc"} startIndex={list ? (list.page - 1) * list.page_size : 0} />
        {list && <Pager page={list} base="/events/past" q={q} />}
      </div>
    </>
  );
}
