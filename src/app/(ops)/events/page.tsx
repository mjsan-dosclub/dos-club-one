import Link from "next/link";
import { requirePageAdmin } from "@/server/page-auth";
import { dashboardOverview, listEvents } from "@/server/events";
import { HttpError } from "@/server/http";
import { Notice } from "../../(sign-in)/ui";
import { EventTable } from "./event-table";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "./ui";

export const metadata = { title: { absolute: "Events · DOS Club One" } };

const fields: FilterField[] = [
  { key: "search", label: "Search events", placeholder: "Episode, title or presenter" },
  { key: "from", label: "Event date from (IST)", type: "date" },
  { key: "to", label: "Event date to (IST)", type: "date" },
  { key: "mode", label: "Event mode", options: [["", "All modes"], ["Online", "Online"], ["Offline", "Offline"], ["Hybrid", "Hybrid"]] },
  { key: "type", label: "Event type", options: [["", "All events"], ["real", "Real events"], ["test", "Test events"]] },
];

// Dashboard: upcoming events (OSF Dashboard), with the totals and the newest registrations.
export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  let list, error: string | null = null;
  try { list = await listEvents({ ...q, period: "upcoming" }, me); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const overview = await dashboardOverview(me);
  return (
    <>
      <PageHead title="Events" sub="Upcoming Friday sessions and other events.">
        <Link className="one-btn one-btn-ghost" href="/events/past">Past events</Link>
        <Link className="one-btn" href="/events/new">Create event</Link>
      </PageHead>
      <div className="ev-stats">
        <div className="one-card"><div className="one-mono one-muted">Events held</div><b className="ev-num">{overview.totals.episodes}</b></div>
        <div className="one-card"><div className="one-mono one-muted">Registrations</div><b className="ev-num">{overview.totals.registrations}</b></div>
      </div>
      <FilterBar fields={fields} q={q} action="/events" exportHref={`/events/export?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")), period: "upcoming" }).toString()}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div style={{ marginTop: 16 }}>
        <EventTable rows={list?.data ?? []} caption="Upcoming events" empty="No upcoming events. Create the next Friday session." base="/events" q={q} sort={q.sort ?? "date_asc"} startIndex={list ? (list.page - 1) * list.page_size : 0} />
        {list && <Pager page={list} base="/events" q={q} />}
      </div>
      {overview.recent.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <Notice title="Newest registrations">{overview.recent.map((r) => `${r.full_name ?? "Unknown"} (${r.college ?? "no college"}) for episode ${r.episode_number}`).join(" · ")}</Notice>
        </div>
      )}
    </>
  );
}
