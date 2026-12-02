import { DataTable } from "@/components/admin/data-table";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { istText, listHistory, pushStats } from "@/server/push";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../events/ui";
import { DeleteAll, DeleteSelected, SendForm } from "./push-forms";

export const metadata = { title: { absolute: "Push notifications · DOS Club One" } };

const fields: FilterField[] = [
  { key: "search", label: "Search history", placeholder: "Title or message" },
  { key: "type", label: "Type", options: [["", "All types"], ["Automated", "Automated"], ["Manual", "Manual"]] },
  { key: "from", label: "Sent from (IST)", type: "date" },
  { key: "to", label: "Sent through (IST)", type: "date" },
];

export default async function PushPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const stats = await pushStats(me);
  let list, error: string | null = null;
  try { list = await listHistory(me, q); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const exportQs = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  return (
    <>
      <PageHead title="Push notifications" sub="Send a message to everyone who allowed notifications on the website, and see what was sent." />
      <div className="dash-stats">
        <div className="one-card"><div className="dash-k">Browsers subscribed</div><b className="ev-num">{stats.browsers}</b></div>
        <div className="one-card"><div className="dash-k">App installs</div><b className="ev-num">{stats.appInstalls}</b></div>
        <div className="one-card"><div className="dash-k">Welcome messages sent</div><b className="ev-num">{stats.welcomeSent}</b></div>
      </div>
      <SendForm />
      <h2 style={{ margin: "28px 0 12px" }}>Notification history</h2>
      <FilterBar fields={fields} q={q} action="/push" exportHref={`/push/export?${exportQs}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <DeleteSelected formId="history-select" />
      <DataTable
        caption="Notification history" base="/push" q={q} sort={q.sort ?? "newest"} rows={list?.data ?? []} getKey={(r) => r.id} empty="No notifications sent yet." startIndex={list ? (list.page - 1) * list.page_size : 0}
        columns={[
          { header: <span className="sr-only">Select</span>, width: "44px", render: (r) => <input type="checkbox" form="history-select" name="ids" value={r.id} aria-label={`Select “${r.title}”`} /> },
          { header: "Date and time (IST)", width: "1.6fr", sort: { asc: "oldest", desc: "newest" }, render: (r) => istText(r.sent_at) },
          { header: "Type", width: "1fr", sort: { asc: "type", desc: "type_desc" }, render: (r) => r.type },
          { header: "Title", width: "2fr", sort: { asc: "title", desc: "title_desc" }, render: (r) => r.title },
          { header: "Body", width: "3fr", render: (r) => r.body },
        ]}
      />
      {list && <Pager page={list} base="/push" q={q} />}
      <DeleteAll />
    </>
  );
}
