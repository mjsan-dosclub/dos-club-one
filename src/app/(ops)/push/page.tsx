import Link from "next/link";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { formatClock, formatDay } from "@/lib/format-time";
import { listHistory, pushStats } from "@/server/push";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../events/ui";
import { DeleteAll, DeleteSelected, SendForm } from "./push-forms";

export const metadata = { title: { absolute: "Push notifications · DOS Club One" } };

const fields: FilterField[] = [
  { key: "search", label: "Search history", placeholder: "Title or message" },
  { key: "type", label: "Type", options: [["", "All types"], ["Automated", "Automated"], ["Manual", "Manual"]] },
  { key: "from", label: "Sent from (IST)", type: "date" },
  { key: "to", label: "Sent through (IST)", type: "date" },
];

const sentAt = (iso: string) => `${formatDay(new Date(iso))}, ${formatClock(new Date(iso))}`;

export default async function PushPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const stats = await pushStats(me);
  let list, error: string | null = null;
  try { list = await listHistory(me, q); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const exportQs = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  const sort = q.sort ?? "newest";
  const href = (extra: Record<string, string>) => `/push?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter((e): e is [string, string] => !!e[1])), ...extra })}`;
  const rows = list?.data ?? [];
  return (
    <>
      <PageHead title="Push notifications" sub="Send a custom push notification and review the history." />
      <div className="ps-stats">
        <div className="ps-stat"><div className="one-eyebrow">Subscribers</div><div className="ps-num">{stats.browsers.toLocaleString("en-IN")}</div></div>
        <div className="ps-stat"><div className="one-eyebrow">Welcome messages sent</div><div className="ps-num">{stats.welcomeSent.toLocaleString("en-IN")}</div></div>
        <div className="ps-stat"><div className="one-eyebrow">Mobile devices</div><div className="ps-num">{stats.appInstalls.toLocaleString("en-IN")}</div></div>
      </div>
      <div className="ps-grid">
        <div className="ps-card">
          <div className="ps-title" id="send-h">Send custom push notification</div>
          <SendForm />
        </div>
        <div className="ps-card">
          <div className="ps-title">Notification history</div>
          <FilterBar fields={fields} q={q} action="/push" exportHref={`/push/export?${exportQs}`} />
          {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
          <div className="ps-table" role="table" aria-label="Notification history">
            <div className="ps-th" role="row">
              <div role="columnheader"><Link href={href({ sort: sort === "title" ? "title_desc" : "title" })}>Title</Link></div>
              <div role="columnheader"><Link href={href({ sort: sort === "type" ? "type_desc" : "type" })}>Type</Link></div>
              <div role="columnheader"><Link href={href({ sort: sort === "newest" ? "oldest" : "newest" })}>Sent</Link></div>
            </div>
            {rows.length === 0 && <div className="ps-empty">No push notifications sent yet.</div>}
            {rows.map((r) => (
              <div key={r.id} className="ps-row" role="row">
                <div role="cell"><input type="checkbox" form="history-select" name="ids" value={r.id} aria-label={`Select “${r.title}”`} /> {r.title}</div>
                <div role="cell">{r.type}</div>
                <div role="cell">{sentAt(r.sent_at)}</div>
              </div>
            ))}
          </div>
          {list && <Pager page={list} base="/push" q={q} />}
          <DeleteSelected formId="history-select" />
        </div>
      </div>
      <DeleteAll />
    </>
  );
}
