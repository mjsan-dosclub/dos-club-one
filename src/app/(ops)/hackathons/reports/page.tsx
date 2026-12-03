import Link from "next/link";
import { REPORT_REASONS } from "@/lib/validation/zing";
import { requirePageAdmin } from "@/server/page-auth";
import { getReport, listReports, reportHackathons } from "@/server/member-reports";
import { HttpError } from "@/server/http";
import { PageHead } from "../../events/ui";
import { DecisionForm } from "./decision-form";
import { ReportFilters } from "./filters";

export const metadata = { title: { absolute: "Member reports · DOS Club One" } };
const STATES: Record<string, string> = { NEW: "New", IN_REVIEW: "In review", RESOLVED: "Resolved" };
const DECISIONS: Record<string, string> = { REMOVE: "Removed from matching", WARN: "Member warned", DISMISS: "Report dismissed" };
const SAVED: Record<string, [string, string]> = { remove: ["Member removed from matching", "They no longer appear in suggestions. The reporter is told it was reviewed."], warn: ["Warning recorded", ""], dismiss: ["Report dismissed", ""] };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const dayYear = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const Pill = ({ s }: { s: string }) => <span className={`rep-pill rep-pill-${s}`}>{STATES[s]}</span>;

// Member reports (canvas 75): filter card, queue beside detail. Super Admin only; reporter names are never shown to the reported member.
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ state?: string; reason?: string; hackathon?: string; id?: string; saved?: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = await searchParams;
  const state = q.state && STATES[q.state] ? q.state : "";
  const reason = q.reason && q.reason in REPORT_REASONS ? q.reason : "";
  const hackathon = q.hackathon && /^[0-9a-f-]{36}$/i.test(q.hackathon) ? q.hackathon : "";
  let rows, hackathons;
  try {
    [rows, hackathons] = await Promise.all([listReports(me, { state: state || undefined, reason: reason || undefined, hackathonId: hackathon || undefined }), reportHackathons(me)]);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    return (
      <>
        <Head />
        <section className="one-card rep-state rep-state-bad" role="alert"><div className="one-eyebrow">Could not load</div><h3>We could not load reports</h3><p>Nothing was changed. Try again.</p><div style={{ marginTop: 12 }}><Link className="one-btn" href="/hackathons/reports">Try again</Link></div></section>
      </>
    );
  }
  const open = q.id ? await getReport(me, q.id).catch((e) => { if (e instanceof HttpError && e.status === 404) return null; throw e; }) : null;
  const keep = new URLSearchParams(Object.entries({ state, reason, hackathon }).filter((e) => e[1]));
  const href = (id: string) => `/hackathons/reports?${new URLSearchParams([...keep, ["id", id]])}`;
  const saved = open && q.saved ? SAVED[q.saved] : undefined;
  return (
    <>
      <Head />
      <ReportFilters state={state} reason={reason} hackathon={hackathon} states={Object.entries(STATES)} reasons={Object.entries(REPORT_REASONS)} hackathons={hackathons} />
      <div className="rep-two">
        <div className="one-card rep-list" role="table" aria-label="Reports">
          <div className="rep-row rep-head" role="row"><div role="columnheader">Report</div><div role="columnheader">Reason</div><div role="columnheader">Reported member</div><div role="columnheader">Status</div></div>
          {rows.length === 0 && <div className="rep-state" role="row"><div className="one-eyebrow">No reports</div><h3>Nothing to review</h3><p>Matching is running safely. New reports appear here at once.</p></div>}
          {rows.map((r) => (
            <Link key={r.id} href={href(r.id)} className={`rep-row${open?.id === r.id ? " rep-on" : ""}`} role="row" aria-current={open?.id === r.id ? "true" : undefined}>
              <div role="cell"><b>{r.code}</b><small>{day(r.reportedOn)}</small></div><div role="cell">{r.reasonLabel}</div><div role="cell">{r.reported}</div><div role="cell"><Pill s={r.state} /></div>
            </Link>))}
        </div>
        <div>
          {saved && (
            <section className="one-card rep-state" role="status" style={{ marginBottom: 16 }}><div className="one-eyebrow">Action saved</div><h3>{saved[0]}</h3>{saved[1] && <p>{saved[1]}</p>}<div style={{ marginTop: 12 }}><span className="rep-pill rep-pill-saved">Saved</span></div></section>)}
          {open ? (
            <section className="one-card rep-detail" aria-labelledby="rep-h">
              <div className="one-eyebrow" id="rep-h">Report {open.code}</div>
              <div className="rep-title"><span>{open.reasonLabel}</span><Pill s={open.state} /></div>
              <dl style={{ margin: "10px 0 0" }}>
                <div className="rep-kv"><dt>Reported on</dt><dd>{dayYear(open.createdAt.toISOString())}</dd></div>
                <div className="rep-kv"><dt>Hackathon</dt><dd>{open.request?.hackathon.title ?? "Not listed"}</dd></div>
                <div className="rep-kv"><dt>Reported member</dt><dd>{open.reported.name}{open.reported.college ? ` · ${open.reported.college}` : ""}</dd></div>
                <div className="rep-kv"><dt>Reported by</dt><dd>{open.reporter.name}{open.reporter.college ? ` · ${open.reporter.college}` : ""}</dd></div>
                <div className="rep-kv"><dt>Earlier reports on this member</dt><dd>{open.earlier.total}{open.earlier.dismissed ? ` (${open.earlier.dismissed} dismissed)` : ""}, {open.earlier.blocks} blocks</dd></div>
              </dl>
              {open.request && (
                <div style={{ marginTop: 14 }}><div className="one-eyebrow">What was sent</div>
                  <div className="rep-sent"><b>Role:</b> {open.request.role ?? "Not listed"}<br /><b>Brings:</b> {open.request.brings ?? "Not listed"}<br /><b>Why you:</b> {open.request.why ?? "Not listed"}</div></div>)}
              {open.state === "RESOLVED" ? (
                <div className="rep-decision" role="status"><div className="one-eyebrow">Decision</div><b>{DECISIONS[open.decision ?? ""] ?? open.decision}</b><br />{open.note}</div>
              ) : <DecisionForm id={open.id} />}
            </section>
          ) : <section className="one-card rep-state"><p>Select a report to see its detail.</p></section>}
        </div>
      </div>
    </>
  );
}

function Head() {
  return (
    <>
      <PageHead title="Member reports" sub="Reports from Connect safely in the student Hackathons module. Review each one and record a decision." />
      <div className="rep-info" role="note"><div className="rep-info-i" aria-hidden="true">i</div><div><b>Only Super Admins see this page</b><span>College admins cannot see who reported whom. Reporter names are never shown to the reported member.</span></div></div>
    </>
  );
}
