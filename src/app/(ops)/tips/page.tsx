import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { DataTable } from "@/components/admin/data-table";
import { formatDay } from "@/lib/format-time";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { listTips, tipChoices } from "@/server/tips";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../events/ui";

export const metadata = { title: { absolute: "Tips · DOS Club One" } };

const SAVED: Record<string, string> = { created: "Tip added.", updated: "Tip saved.", deleted: "Tip deleted." };

export default async function TipsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const { saved, ...query } = q;
  const { domains } = await tipChoices(me);
  const fields: FilterField[] = [
    { key: "search", label: "Search tips", placeholder: "Tip text or speaker" },
    { key: "domain", label: "Domain", options: [["", "All domains"], ...domains.map((d): [string, string] => [d.key, d.label])] },
    { key: "status", label: "Status", options: [["", "All"], ["published", "Published"], ["draft", "Draft"]] },
    { key: "week", label: "Tip of the week", options: [["", "Any"], ["yes", "Tip of the week only"]] },
  ];
  let list, error: string | null = null;
  try { list = await listTips(me, query); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const exportQs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  return (
    <>
      <PageHead title="Tips" sub="Short practical tips shown on the website. Only published tips are public.">
        <Link className="one-btn" href="/tips/new">Add tip</Link>
      </PageHead>
      <FlashNotice text={saved ? (SAVED[saved] ?? null) : null} dismissHref="/tips" />
      <FilterBar fields={fields} q={query} action="/tips" exportHref={`/tips/export?${exportQs}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div style={{ marginTop: 16 }}>
        <DataTable
          caption="Tips" base="/tips" q={query} sort={query.sort ?? "created_desc"} rows={list?.data ?? []} getKey={(r) => r.id} empty="No tips yet." startIndex={list ? (list.page - 1) * list.page_size : 0}
          columns={[
            { header: "Tip", width: "4fr", sort: { asc: "text", desc: "text_desc" }, render: (r) => <><Link href={`/tips/${r.id}/edit`} className="dt-name">{r.text}</Link>{r.is_tip_of_week && <> <span className="one-badge">Tip of the week</span></>}</> },
            { header: "Episode", width: "1fr", render: (r) => (r.episode_number ? `#${r.episode_number}` : "—") },
            { header: "Speaker", width: "1.5fr", render: (r) => r.speaker_name ?? "—" },
            { header: "Status", width: "1.4fr", sort: { asc: "published_desc", desc: "created_asc" }, render: (r) => (r.published_at ? `Published ${formatDay(new Date(r.published_at))} ${new Date(r.published_at).getUTCFullYear()}` : "Draft") },
            { header: "Actions", width: "1fr", render: (r) => <Link className="dt-name" href={`/tips/${r.id}/edit`}>Edit</Link> },
          ]}
        />
        {list && <Pager page={list} base="/tips" q={query} />}
      </div>
    </>
  );
}
