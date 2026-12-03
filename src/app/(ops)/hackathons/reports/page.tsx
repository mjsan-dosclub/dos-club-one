import Link from "next/link";
import { REPORT_REASONS } from "@/lib/validation/zing";
import { requirePageAdmin } from "@/server/page-auth";
import { getReport, listReports } from "@/server/member-reports";
import { HttpError } from "@/server/http";
import { PageHead } from "../../events/ui";
import { DecisionForm } from "./decision-form";

export const metadata = { title: { absolute: "Member reports · DOS Club One" } };
const STATES: Record<string, string> = { NEW: "New", IN_REVIEW: "In review", RESOLVED: "Resolved" };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

// Member reports (canvas 75): queue and detail. Super Admin only; reporter names are never shown to the reported member.
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ state?: string; reason?: string; id?: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = await searchParams;
  const state = q.state && STATES[q.state] ? q.state : undefined;
  const reason = q.reason && q.reason in REPORT_REASONS ? q.reason : undefined;
  const rows = await listReports(me, { state, reason });
  const open = q.id ? await getReport(me, q.id).catch((e) => { if (e instanceof HttpError && e.status === 404) return null; throw e; }) : null;
  const link = (o: Record<string, string | undefined>) => `/hackathons/reports?${new URLSearchParams(Object.entries({ state, reason, ...o }).filter((e): e is [string, string] => !!e[1])).toString()}`;
  return (
    <>
      <PageHead title="Member reports" sub="Reports from Connect safely in the student Hackathons module. Review each one and record a decision." />
      <div className="one-callout" role="note"><b>Only Super Admins see this page.</b> College admins cannot see who reported whom. Reporter names are never shown to the reported member.</div>
      <nav className="m-pills" aria-label="Report status"><Link href={link({ state: undefined })} className={!state ? "m-pill-on" : undefined}>All</Link>{Object.entries(STATES).map(([k, l]) => <Link key={k} href={link({ state: k })} className={state === k ? "m-pill-on" : undefined}>{l}</Link>)}</nav>
      <p className="one-help">Reason: <Link className="one-link" href={link({ reason: undefined })}>All reasons</Link>{Object.entries(REPORT_REASONS).map(([k, l]) => <span key={k}> · <Link className="one-link" href={link({ reason: k })}>{l}</Link></span>)}</p>
      <div className="zing-two">
        <div className="dt" role="table" aria-label="Reports">
          <div className="dt-row dt-head" role="row" style={{ gridTemplateColumns: "0.8fr 1.6fr 1.6fr 0.8fr" }}><div role="columnheader">Report</div><div role="columnheader">Reason</div><div role="columnheader">Reported member</div><div role="columnheader">Status</div></div>
          {rows.length === 0 && <div className="dt-empty" role="row">Nothing to review. Matching is running safely. New reports appear here at once.</div>}
          {rows.map((r) => (
            <div key={r.id} className="dt-row" role="row" style={{ gridTemplateColumns: "0.8fr 1.6fr 1.6fr 0.8fr" }}>
              <div role="cell"><Link className="one-link" href={link({ id: r.id })}>{r.code}</Link><div className="one-help">{day(r.reportedOn)}</div></div><div role="cell">{r.reasonLabel}</div><div role="cell">{r.reported}</div><div role="cell">{STATES[r.state]}</div>
            </div>))}
        </div>
        {open && (
          <section className="one-card" aria-labelledby="rep-h"><h2 id="rep-h" style={{ marginTop: 0 }}>Report {open.code}</h2><p><b>{open.reasonLabel}</b> · {STATES[open.state]}</p>
            <dl><dt className="one-eyebrow">Reported on</dt><dd>{day(open.createdAt.toISOString())}</dd><dt className="one-eyebrow">Hackathon</dt><dd>{open.request?.hackathon.title ?? "Not listed"}</dd>
              <dt className="one-eyebrow">Reported member</dt><dd>{open.reported.name}{open.reported.college ? ` · ${open.reported.college}` : ""}</dd><dt className="one-eyebrow">Reported by</dt><dd>{open.reporter.name}{open.reporter.college ? ` · ${open.reporter.college}` : ""}</dd>
              <dt className="one-eyebrow">Earlier reports on this member</dt><dd>{open.earlier.total} ({open.earlier.dismissed} dismissed), {open.earlier.blocks} blocks</dd>
              {open.request && (<><dt className="one-eyebrow">What was sent</dt><dd>Role: {open.request.role ?? "Not listed"}<br />Brings: {open.request.brings ?? "Not listed"}<br />Why: {open.request.why ?? "Not listed"}</dd></>)}</dl>
            {open.state === "RESOLVED" ? <div className="one-callout" role="status"><b>Decision: {open.decision}.</b> {open.note}</div> : <DecisionForm id={open.id} />}
          </section>)}
      </div>
    </>
  );
}
