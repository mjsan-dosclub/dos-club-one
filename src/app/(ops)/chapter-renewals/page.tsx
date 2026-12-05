import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { formatDay } from "@/lib/format-time";
import { listChapterRenewals, STATUS_LABEL } from "@/server/chapter-renewals";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead, parseQuery } from "../events/ui";

export const metadata = { title: { absolute: "Chapter renewals · DOS Club One" } };

const TABS = [["soon", "Ending in 60 days"], ["grace", "Grace"], ["expired", "Expired"], ["suspended", "Suspended"], ["exception", "Exception"], ["all", "All"]] as const;
const DONE: Record<string, string> = { renewed: "Renewal recorded.", pending: "Renewal recorded. It takes effect when the college admin chooses the students to keep and confirms.", extended: "Term extended.", allowed: "Access allowed.", suspended: "Chapter suspended." };
const dayYear = (iso: string) => `${formatDay(new Date(`${iso}T00:00:00Z`))} ${iso.slice(0, 4)}`;
const PILL: Record<string, string> = { active: "one-badge-ok", grace: "one-badge-warn", expired: "one-badge-muted", suspended: "one-badge-danger", exception: "one-badge-info", not_started: "one-badge-muted", always_on: "one-badge-info" };

export default async function ChapterRenewalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams) as Record<string, string | undefined>;
  const status = TABS.some((t) => t[0] === q.status) ? q.status! : "soon";
  const limit = Math.min(200, Math.max(20, Number(q.limit) || 20));
  const data = await listChapterRenewals(me, { status, search: q.search, limit });
  const href = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ status, search: q.search, ...extra }).filter((e): e is [string, string] => !!e[1] && !(e[0] === "status" && e[1] === "soon")));
    return `/chapter-renewals${p.size ? `?${p}` : ""}`;
  };
  const exportQs = new URLSearchParams(Object.entries({ status, search: q.search }).filter((e): e is [string, string] => !!e[1])).toString();
  const bounced = data.bouncedRows;
  return (
    <>
      <PageHead title="Chapter renewals" sub="Colleges pay offline. Record the payment here to renew a chapter.">
        <Link className="one-btn one-btn-ghost cr-btn" href={`/chapter-renewals/export?${exportQs}`}>Export CSV</Link>
      </PageHead>
      <FlashNotice text={q.done ? (DONE[q.done] ?? null) : null} dismissHref={href({ done: undefined })} />
      <div className="cr-filters">
        <form action="/chapter-renewals" className="cr-search">
          <input type="hidden" name="status" value={status} />
          <input className="cr-search-in" name="search" defaultValue={q.search ?? ""} placeholder="Search chapter" aria-label="Search chapter" />
        </form>
        {TABS.map(([k, label]) => (
          <Link key={k} href={href({ status: k, limit: undefined, done: undefined })} className={`cr-chip${status === k ? " cr-chip-on" : ""}`} aria-current={status === k ? "page" : undefined}>{label} {data.counts[k]}</Link>
        ))}
      </div>
      {data.rows.length === 0 ? (
        <div className="cr-card cr-state">
          <div className="cr-eyebrow">Nothing due</div>
          <div className="cr-state-title">No chapters are due</div>
          <div className="cr-sub">Chapters that end in the next 60 days appear here.</div>
        </div>
      ) : (
        <div className="cr-table" role="table" aria-label="Chapter renewals">
          <div className="cr-th" role="row"><div>Chapter</div><div>Ends</div><div>Status</div><div>Seats used</div><div>Email to college admin</div><div><span className="cr-sr">Action</span></div></div>
          {data.rows.map((r) => (
            <div key={r.id} className="cr-row" role="row">
              <div><div className="cr-name">{r.name}</div></div>
              <div>{dayYear(r.endsOn)}</div>
              <div><span className={`one-badge ${PILL[r.status.kind]}`}>{STATUS_LABEL[r.status.kind]}</span></div>
              <div>{r.seatsUsed} of {r.seats}</div>
              <div>
                {r.status.kind === "exception" ? <span className="one-badge one-badge-info cr-until">Until {dayYear(r.accessUntil!)}</span> : (
                  <>
                    {([30, 14, 7, 1] as const).map((d) => <span key={d} className={`cr-tick${r.sent[d] ? " cr-tick-on" : ""}`}>{d} {r.sent[d] ? "✓" : "·"}</span>)}
                    {r.bounced && <span className="one-badge one-badge-danger">bounced</span>}
                  </>
                )}
              </div>
              <div><Link className="one-btn one-btn-ghost cr-btn" href={`/chapter-renewals/${r.id}`}>Renew</Link></div>
            </div>
          ))}
          <div className="cr-foot">
            <span>Showing {data.rows.length} of {data.total}</span>
            {data.total > data.rows.length && <Link className="one-btn one-btn-ghost cr-btn" href={href({ limit: String(limit + 20) })}>Load 20 more</Link>}
          </div>
        </div>
      )}
      {bounced.length > 0 && (
        <>
          <div className="cr-gap" />
          <div className="cr-warn" role="alert">
            <div className="cr-i" aria-hidden="true">!</div>
            <div>
              <div className="cr-warn-t">{bounced.length} renewal email{bounced.length === 1 ? "" : "s"} bounced</div>
              <div className="cr-warn-d">{bounced.map((b) => b.name).join(", ")}: the admin address bounced. Phone the college. The email send log is on the chapter page.</div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
