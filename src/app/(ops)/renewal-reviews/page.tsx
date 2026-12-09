import Image from "next/image";
import Link from "next/link";
import { formatDay } from "@/lib/format-time";
import { requirePageAdmin } from "@/server/page-auth";
import { getReview, listReviews, type ReviewRow } from "@/server/renewal-review";
import { PageHead, parseQuery } from "../events/ui";
import { ReviewForm } from "./review-form";

export const metadata = { title: { absolute: "Renewal reviews · DOS Club One" } };

const TABS = [["pending", "Pending"], ["approved", "Approved"], ["rejected", "Not approved"], ["all", "All"]] as const;
const ID = /^[0-9a-f-]{36}$/;
const day = (d: Date) => formatDay(d);
const dayYear = (d: Date) => `${formatDay(d)} ${new Date(d.getTime() + 19_800_000).getUTCFullYear()}`; // IST year

const Status = ({ s }: { s: ReviewRow["status"] }) =>
  s === "UNDER_REVIEW" ? <span className="one-badge one-badge-warn">Pending</span> : s === "APPROVED" ? <span className="one-badge one-badge-ok">Approved</span> : <span className="one-badge one-badge-danger">Not approved</span>;

export default async function RenewalReviewsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams) as Record<string, string | undefined>;
  const status = TABS.some((t) => t[0] === q.status) ? q.status! : "pending";
  const limit = Math.min(200, Math.max(20, Number(q.limit) || 20));
  let data: Awaited<ReturnType<typeof listReviews>> | null = null;
  try { data = await listReviews(me, { status, search: q.search, limit }); } catch { data = null; }
  if (!data) throw new Error("reviews");
  const picked = q.review && ID.test(q.review) ? await getReview(me, q.review) : null;
  const open = picked ?? data.rows[0] ?? null;
  const href = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ status, search: q.search, ...extra }).filter((e): e is [string, string] => !!e[1] && !(e[0] === "status" && e[1] === "pending")));
    return `/renewal-reviews${p.size ? `?${p}` : ""}`;
  };
  return (
    <>
      <PageHead title="Renewal reviews" sub="ID cards from students who are studying for a master's or another degree. They can pay only after approval." />
      <div className="rv-filters">
        <form action="/renewal-reviews" className="rv-search">
          <input type="hidden" name="status" value={status} />
          <input className="rv-search-in" name="search" defaultValue={q.search ?? ""} placeholder="Search student" aria-label="Search student" />
        </form>
        {TABS.map(([k, label]) => (
          <Link key={k} href={href({ status: k, limit: undefined, review: undefined })} className={`rv-chip${status === k ? " rv-chip-on" : ""}`} aria-current={status === k ? "page" : undefined}>{label} {data.counts[k]}</Link>
        ))}
      </div>
      {data.rows.length === 0 && !open ? (
        <div className="rv-card rv-state">
          <div className="rv-eyebrow">Nothing to review</div>
          <div className="rv-state-title">No ID cards waiting</div>
          <div className="rv-sub">New ones appear here when a student sends one.</div>
        </div>
      ) : (
        <div className="rv-grid">
          <div className="rv-table" role="table" aria-label="Renewal reviews">
            <div className="rv-th" role="row">
              <div role="columnheader">Student</div><div role="columnheader">Claim</div><div role="columnheader">Sent</div><div role="columnheader">Status</div><div role="columnheader"><span className="rv-sr">Action</span></div>
            </div>
            {data.rows.map((r) => (
              <div key={r.id} className="rv-row" role="row">
                <div role="cell"><div className="rv-name">{r.name}</div><div className="rv-mail">{r.email}</div></div>
                <div role="cell">{r.degreeLevel}</div>
                <div role="cell">{day(r.submittedAt)}</div>
                <div role="cell"><Status s={r.status} /></div>
                <div role="cell"><Link className={`one-btn rv-btn${r.status === "UNDER_REVIEW" ? "" : " one-btn-ghost"}`} href={href({ review: r.id, limit: String(limit) })}>{r.status === "UNDER_REVIEW" ? "Review" : "View"}</Link></div>
              </div>
            ))}
            <div className="rv-foot">
              <span>Showing {data.rows.length} of {data.total}</span>
              {data.total > data.rows.length && <Link className="one-btn one-btn-ghost rv-btn" href={href({ limit: String(limit + 20), review: open?.id })}>Load 20 more</Link>}
            </div>
          </div>
          {open && (
            <div className="rv-card rv-panel">
              <div className="rv-panel-title">{open.status === "UNDER_REVIEW" ? "Review" : "Student"} {open.name}</div>
              <div className="rv-sub">{open.email} &middot; {open.chapter}</div>
              {open.cardKept ? <Image className="rv-img" src={`/renewal-reviews/${open.id}/card`} alt={`Student ID card of ${open.name}`} width={400} height={170} unoptimized /> : <div className="rv-img rv-gone">The ID card was deleted when the membership expired.</div>}
              <div className="rv-line"><span>Claim</span><span>{open.degreeLevel}</span></div>
              <div className="rv-line"><span>Name on profile</span><span>{open.name}</span></div>
              <div className="rv-line"><span>Sent</span><span>{dayYear(open.submittedAt)}</span></div>
              {open.status === "UNDER_REVIEW" ? (
                <ReviewForm key={open.id} id={open.id} price={data.studyingPrice} />
              ) : (
                <>
                  <div className="rv-line"><span>Decision</span><span><Status s={open.status} /></span></div>
                  {open.reason && <div className="rv-line"><span>Reason</span><span>{open.reason}</span></div>}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
