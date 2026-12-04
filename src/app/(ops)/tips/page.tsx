import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { formatDay } from "@/lib/format-time";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { getTip, listTips, tipChoices } from "@/server/tips";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../events/ui";
import { DeleteTip } from "./delete-tip";
import { TipForm } from "./tip-form";

export const metadata = { title: { absolute: "Tips · DOS Club One" } };

const SAVED: Record<string, string> = { created: "Tip added.", updated: "Tip saved.", deleted: "Tip deleted." };
const ID = /^[1-9]\d{0,9}$/;

export default async function TipsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const { saved, edit, pick, confirm, ...query } = q as typeof q & { edit?: string; pick?: string; confirm?: string };
  const editing = edit && ID.test(edit) ? await getTip(me, Number(edit)) : null;
  const picked = pick && ID.test(pick) ? await getTip(me, Number(pick)) : null;
  const { episodes, speakers, domains } = await tipChoices(me, editing?.domain);
  const labelOf = new Map(domains.map((d) => [d.key, d.label]));
  const fields: FilterField[] = [
    { key: "search", label: "Search tips", placeholder: "Tip text or speaker" },
    { key: "domain", label: "Domain", options: [["", "All domains"], ...domains.map((d): [string, string] => [d.key, d.label])] },
    { key: "status", label: "Status", options: [["", "All"], ["published", "Published"], ["draft", "Draft"]] },
    { key: "week", label: "Tip of the week", options: [["", "Any"], ["yes", "Tip of the week only"]] },
  ];
  let list, error: string | null = null;
  try { list = await listTips(me, query); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const exportQs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  const sort = query.sort ?? "created_desc";
  const href = (extra: Record<string, string>) => `/tips?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter((e): e is [string, string] => !!e[1])), ...extra })}`;
  const rows = list?.data ?? [];
  return (
    <>
      <PageHead title="Tips" sub="Short tips shown to students on the website and in the app.">
        <Link className="one-btn tp-btn" href="/tips">New tip</Link>
      </PageHead>
      <FlashNotice text={saved ? (SAVED[saved] ?? null) : null} dismissHref="/tips" />
      <FilterBar fields={fields} q={query} action="/tips" exportHref={`/tips/export?${exportQs}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div className="tp-grid">
        <div className="tp-card">
          <div className="tp-title">{editing ? "Edit tip" : "New tip"}</div>
          <TipForm key={editing?.id ?? "new"} id={editing?.id ?? null} choices={{ episodes, speakers, domains }}
            initial={editing ? { text: editing.text, episode_id: editing.episode_id, speaker_id: editing.speaker_id, domain: editing.domain, is_tip_of_week: editing.is_tip_of_week, published: editing.published_at !== null } : { text: "", episode_id: null, speaker_id: null, domain: null, is_tip_of_week: false, published: false }} />
        </div>
        <div className="tp-card">
          <div className="tp-table" role="table" aria-label="Tips">
            <div className="tp-th" role="row">
              <div role="columnheader"><Link href={href({ sort: sort === "text" ? "text_desc" : "text" })}>Tip</Link></div>
              <div role="columnheader">Episode</div>
              <div role="columnheader">Speaker</div>
              <div role="columnheader">Domain</div>
              <div role="columnheader"><Link href={href({ sort: sort === "published_desc" ? "created_asc" : "published_desc" })}>Published</Link></div>
            </div>
            {rows.length === 0 && <div className="tp-empty">No tips yet.</div>}
            {rows.map((r) => (
              <div key={r.id} className="tp-row" role="row" data-on={picked?.id === r.id || undefined}>
                <div role="cell"><Link href={href({ pick: String(r.id) })} className="tp-tip">{r.text}</Link>{r.is_tip_of_week && <> <span className="tp-pill">Tip of the week</span></>}</div>
                <div role="cell">{r.episode_number ? `EP ${r.episode_number}` : "—"}</div>
                <div role="cell">{r.speaker_name ?? "—"}</div>
                <div role="cell">{r.domain ? (labelOf.get(r.domain) ?? r.domain) : "—"}</div>
                <div role="cell">{r.published_at ? formatDay(new Date(r.published_at)) : "Draft"}</div>
              </div>
            ))}
          </div>
          {list && <Pager page={list} base="/tips" q={query} />}
          {picked && (
            <>
              <div className="tp-btns tp-row-actions">
                <Link className="one-btn one-btn-ghost tp-btn" href={`/tips?edit=${picked.id}`}>Edit</Link>
                <Link className="one-btn one-btn-link tp-btn" href={`/tips?pick=${picked.id}&confirm=delete`}>Delete</Link>
              </div>
              {confirm === "delete" && <DeleteTip id={picked.id} />}
            </>
          )}
        </div>
      </div>
    </>
  );
}
