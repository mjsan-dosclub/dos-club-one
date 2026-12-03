import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { DataTable } from "@/components/admin/data-table";
import { FORMATS, REG_STATUSES, SOURCES } from "@/lib/validation/hackathon";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { getHackathon, hackathonCounts, listHackathons, reviewQueue } from "@/server/hackathons";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../../events/ui";
import { HackathonForm } from "../hackathon-form";

export const metadata = { title: { absolute: "Hackathons · DOS Club One" } };

const SAVED: Record<string, string> = { approved: "Event approved and published.", hidden: "Event hidden.", review: "Event sent back to review.", created: "Added to the review queue.", corrections: "Corrections saved." };
const dayText = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const prizeText = (e: { prizeKind: string; currency: string | null; prizeValue: number | null }) => e.prizeKind === "AMOUNT" ? `${e.currency} ${e.prizeValue?.toLocaleString("en-IN")} cash prizes` : e.prizeKind === "NONE" ? "No cash prize" : "Cash prize not listed";

export default async function HackathonsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const { saved, id: pickedId, ...query } = q;
  const tab = query.tab === "review" || query.tab === "hidden" ? query.tab : "approved";
  const counts = await hackathonCounts(me);
  const tabs: [string, string, string][] = [["approved", `Approved events (${counts.approved})`, "/hackathons/events"], ["review", `Scraped and manual review (${counts.review})`, "/hackathons/events?tab=review"], ["hidden", `Hidden (${counts.hidden})`, "/hackathons/events?tab=hidden"]];
  const fields: FilterField[] = [
    { key: "search", label: tab === "review" ? "Search queue" : "Search event title", placeholder: tab === "review" ? "Search queue" : "Search event title" },
    { key: "status", label: "Registration status", options: [["", "Any"], ...Object.entries(REG_STATUSES)] },
    { key: "format", label: "Format", options: [["", "Any"], ...Object.entries(FORMATS)] },
    { key: "source", label: "Source", options: [["", "Any"], ...Object.entries(SOURCES)] },
  ];
  return (
    <>
      <PageHead title="Hackathons" sub="Manage published events and review manually entered or bulk-uploaded submissions.">
        <Link className="one-btn one-btn-ghost" href="/hackathons/events/bulk">Bulk upload</Link>
        <Link className="one-btn" href="/hackathons/events/new">Add hackathon</Link>
      </PageHead>
      <FlashNotice text={saved ? (SAVED[saved] ?? null) : null} dismissHref="/hackathons/events" />
      <nav className="hk-tabs" aria-label="Hackathon views">
        {tabs.map(([k, l, href]) => <Link key={k} href={href} className={k === tab ? "hk-tab-on" : undefined} aria-current={k === tab ? "page" : undefined}>{l}</Link>)}
        <Link href="/hackathons/events/new">Add event</Link>
      </nav>
      <FilterBar fields={fields} q={query} action="/hackathons/events" hidden={{ tab }} />
      {tab === "review" ? <ReviewTab query={query} pickedId={pickedId} /> : <ListTab tab={tab} query={query} />}
    </>
  );

  async function ReviewTab({ query, pickedId }: { query: Record<string, string | undefined>; pickedId?: string }) {
    const queue = await reviewQueue(me, query.search);
    const current = queue.find((x) => x.id === pickedId) ?? queue[0];
    const ev = current ? await getHackathon(me, current.id).catch(() => null) : null;
    if (queue.length === 0) return <p className="one-card">Nothing waiting for review.</p>;
    return (
      <div className="hk-review">
        <div>
          {queue.map((x) => (
            <Link key={x.id} href={`/hackathons/events?tab=review&id=${x.id}`} className={`hk-q${x.id === current?.id ? " hk-q-on" : ""}`}>
              <b>{x.title}</b><span>{x.source === "BULK" ? "Bulk upload" : "Manual"} · Needs review</span>
            </Link>
          ))}
          <p className="one-help">{queue.length} event{queue.length === 1 ? "" : "s"} need review</p>
        </div>
        <div className="one-card hk-detail">
          {ev && (
            <>
              <div className="hk-rhead">
                <div><span className="one-eyebrow">Official source · {ev.source === "BULK" ? "Bulk upload" : "Manual"}</span><h2 style={{ margin: "2px 0 0" }}>{ev.title}</h2></div>
                <a className="one-btn one-btn-ghost" href={ev.officialUrl} target="_blank" rel="noopener noreferrer">Open official event ↗</a>
              </div>
              <div className="one-notice m-gap"><span className="one-notice-icon">!</span><div><b>Check the official page</b><span>Verify every detail against the official event page before approval.</span></div></div>
              <HackathonForm key={ev.id} initial={ev} mode="review" back="queue" />
            </>
          )}
        </div>
      </div>
    );
  }

  async function ListTab({ tab, query }: { tab: string; query: Record<string, string | undefined> }) {
    let list, error: string | null = null;
    try { list = await listHackathons(me, { ...query, tab }); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
    return (
      <>
        {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
        <DataTable
          caption="Hackathons" base="/hackathons/events" q={{ ...query, tab }} sort={query.sort ?? "newest"} rows={list?.data ?? []} getKey={(r) => r.id} empty={tab === "hidden" ? "No hidden events." : "No approved events yet."} startIndex={list ? (list.page - 1) * list.page_size : 0}
          columns={[
            { header: "Event / prize", width: "2.4fr", sort: { asc: "title", desc: "title_desc" }, render: (r) => (<div><Link href={`/hackathons/events/${r.id}`} className="dt-name">{r.title}</Link><div className="one-muted dt-sub">{r.organizer}</div><div className="dt-sub" style={{ color: r.prizeKind === "AMOUNT" ? "var(--one-amber)" : "var(--text-muted)" }}>{prizeText(r)}</div></div>) },
            { header: "Format / location", width: "1.4fr", render: (r) => (<div>{FORMATS[r.format as keyof typeof FORMATS] ?? r.format}<div className="one-muted dt-sub">{r.format === "ONLINE" ? "Online" : [r.city, r.country].filter(Boolean).join(", ") || "—"}</div></div>) },
            { header: "Event dates", width: "1.3fr", sort: { asc: "oldest", desc: "newest" }, render: (r) => dayText(r.startsOn) },
            { header: "Status", width: "1fr", render: (r) => <span className="one-badge one-badge-info">{(REG_STATUSES[r.regStatus as keyof typeof REG_STATUSES] ?? r.regStatus).toLowerCase()}</span> },
            { header: "Source", width: "1fr", render: (r) => SOURCES[r.source as keyof typeof SOURCES] ?? r.source },
            { header: "Actions", width: "0.8fr", render: (r) => <Link className="dt-name" href={`/hackathons/events/${r.id}`}>Edit</Link> },
          ]}
        />
        {list && <Pager page={list} base="/hackathons/events" q={{ ...query, tab }} />}
      </>
    );
  }
}
