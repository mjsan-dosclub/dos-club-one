import Link from "next/link";
import { formatClock, formatDay } from "@/lib/format-time";
import { listEmailTests, listSuppressions, PAGE_STEP, TEST_SUBJECT, TEST_TEXT } from "@/server/email-suppressions";
import { requirePageAdmin } from "@/server/page-auth";
import { DeleteTestButton } from "./delete-test-button";
import { RemoveButton } from "./remove-button";
import { TestForm } from "./test-form";

export const metadata = { title: { absolute: "Blocked email addresses · DOS Club One" } };

type Sp = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const TEST_LABEL = { SENT: ["Sent, waiting", "one-badge-info"], DELIVERED: ["Delivered", "one-badge-ok"], BOUNCED: ["Bounced", "one-badge-danger"], COMPLAINT: ["Spam complaint", "one-badge-danger"], FAILED: ["Not sent", "one-badge-danger"] } as const;
const LABEL = { BOUNCE: "Bounced", COMPLAINT: "Spam complaint" } as const;

export default async function EmailSuppressionsPage({ searchParams }: { searchParams: Promise<Sp> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const sp = await searchParams;
  const q = one(sp.q)?.slice(0, 100) ?? "";
  const reason = one(sp.reason) === "BOUNCE" || one(sp.reason) === "COMPLAINT" ? (one(sp.reason) as "BOUNCE" | "COMPLAINT") : undefined;
  const n = Math.max(PAGE_STEP, Math.min(500, Number(one(sp.n)) || PAGE_STEP));
  const [data, tests] = await Promise.all([listSuppressions(me, { q, reason, n }), listEmailTests(me)]);
  const href = (over: { reason?: string; n?: number }) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    const r = "reason" in over ? over.reason : reason;
    if (r) p.set("reason", r);
    if (over.n) p.set("n", String(over.n));
    return `/platform/email-suppressions${p.size ? `?${p}` : ""}`;
  };
  const chip = (label: string, count: number, on: boolean, to: string) => <Link key={label} href={to} className={`cs-chip${on ? " cs-chip-on" : ""}`} aria-current={on ? "true" : undefined}>{label} ({count})</Link>;
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>Blocked email addresses</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>We never send email to these addresses, because they bounced for good or marked our email as spam. This protects our sending reputation.</div>
        </div>
      </div>
      <TestForm subject={TEST_SUBJECT} body={TEST_TEXT} />
      <div className="ops-table" role="table" aria-label="Recent test emails" style={{ marginTop: 16 }}>
        <div className="seat-row sup-test-row ops-head" role="row"><div role="columnheader">Test sent to</div><div role="columnheader">Result</div><div role="columnheader">Sent at</div><div role="columnheader">Note</div><div role="columnheader">Action</div></div>
        {tests.length === 0 && <div className="ops-empty" role="row">No test emails yet.</div>}
        {tests.map((t) => {
          const d = new Date(t.createdAt);
          return (
            <div className="seat-row sup-test-row" role="row" key={t.id}>
              <div role="cell"><b>{t.to}</b></div>
              <div role="cell"><span className={`one-badge ${TEST_LABEL[t.status][1]}`}>{TEST_LABEL[t.status][0]}</span></div>
              <div role="cell">{formatDay(d)} {formatClock(d)}</div>
              <div role="cell">{t.detail ?? (t.status === "SENT" ? "Amazon SES accepted it. Refresh to see if it was delivered." : "")}</div>
              <div role="cell"><DeleteTestButton id={t.id} /></div>
            </div>
          );
        })}
        <div className="ops-empty" role="row"><Link className="one-btn one-btn-ghost" href="/platform/email-suppressions">Refresh results</Link></div>
      </div>
      <div className="ops-pagehead" style={{ marginTop: 26 }}><div><h2 className="sup-h2">Blocked addresses</h2></div></div>
      <div className="cs-filters" role="search" aria-label="Filters">
        <form method="get" action="/platform/email-suppressions">
          {reason && <input type="hidden" name="reason" value={reason} />}
          <label htmlFor="sup-q" className="sr-only">Search by address</label>
          <input id="sup-q" name="q" className="cs-search" placeholder="Search by email address" defaultValue={q} autoComplete="off" />
          <button type="submit" className="sr-only">Search</button>
        </form>
        {chip("All", data.counts.all, !reason, href({ reason: undefined }))}
        {chip("Bounced", data.counts.bounce, reason === "BOUNCE", href({ reason: "BOUNCE" }))}
        {chip("Spam complaint", data.counts.complaint, reason === "COMPLAINT", href({ reason: "COMPLAINT" }))}
      </div>
      <div className="ops-table" role="table" aria-label="Blocked email addresses">
        <div className="seat-row sup-row ops-head" role="row"><div role="columnheader">Email</div><div role="columnheader">Why</div><div role="columnheader">Bounce type</div><div role="columnheader">Blocked on</div><div role="columnheader">Action</div></div>
        {data.rows.length === 0 && <div className="ops-empty" role="row">{q || reason ? "No blocked address matches." : "No blocked addresses. An address appears here after a permanent bounce or a spam complaint."}</div>}
        {data.rows.map((r) => {
          const d = new Date(r.createdAt);
          return (
            <div className="seat-row sup-row" role="row" key={r.id}>
              <div role="cell"><b>{r.email}</b></div>
              <div role="cell"><span className={`one-badge ${r.reason === "COMPLAINT" ? "one-badge-danger" : "one-badge-warn"}`}>{LABEL[r.reason]}</span></div>
              <div role="cell">{r.bounceType ?? "—"}</div>
              <div role="cell">{formatDay(d)} {d.toLocaleDateString("en-GB", { year: "numeric", timeZone: "Asia/Kolkata" })}</div>
              <div role="cell"><RemoveButton id={r.id} /></div>
            </div>
          );
        })}
        {data.total > data.rows.length && <div className="ops-empty" role="row">Showing {data.rows.length} of {data.total} &middot; <Link className="one-btn one-btn-ghost" href={href({ n: n + PAGE_STEP })}>Load {PAGE_STEP} more</Link></div>}
      </div>
    </>
  );
}
