import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { myConnections } from "@/server/team";
import { LIMITS, REPORT_REASONS } from "@/lib/validation/zing";
import { ZingHead } from "../zing-head";
import { ConnectControls, ReportForm } from "./controls";

export const metadata = { title: { absolute: "Connect safely · DOS Club One" } };

// Connect safely (canvas 73): send a request, they accept, and only then do both see name, college, LinkedIn, GitHub and Discord.
export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const me = await requireMember();
  const [{ sent }, c] = await Promise.all([searchParams, myConnections(me.memberId)]);
  return (
    <>
      <ZingHead title="Connect safely" sub="You send a request to join. They say yes or no. Only then do you see each other's LinkedIn, GitHub and Discord." />
      <p><Link className="one-link" href="/zing/team">← See other matches</Link></p>
      {sent && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>Request sent. We will tell you when they reply.</span></div>}
      <div className="zing-grid zing-grid-18">
        <section className="one-card"><div className="one-eyebrow">1. Requests you sent</div>
          {c.sent.length === 0 ? <p className="one-muted">None yet.</p> : c.sent.map((s) => <div key={s.id} className="zing-row"><span><b>{s.label}</b> · {s.hackathon}<div className="one-help">{s.state === "PENDING" ? "Waiting for a reply" : "Not this time. Members can decline without giving a reason. Try another match."}</div></span><ConnectControls id={s.id} kind={s.state === "PENDING" ? "cancel" : "none"} /></div>)}</section>
        <section className="one-card"><div className="one-eyebrow">2. They decide: requests to you</div>
          {c.received.length === 0 ? <p className="one-muted">No open requests.</p> : c.received.map((r) => (
            <div key={r.id} className="zing-req"><b>Request to join a team</b><div className="one-muted">From a hidden member</div>
              <p><b>Hackathon:</b> {r.hackathon}<br /><b>Their role:</b> {r.role ?? "Not listed"}<br /><b>They bring:</b> {r.brings ?? "Not listed"}<br /><b>Took part in:</b> {r.took}</p>
              <ConnectControls id={r.id} kind="decide" /><ReportForm requestId={r.id} /></div>))}</section>
        <section className="one-card"><div className="one-eyebrow">3. Your connections</div>
          {c.connected.length === 0 ? <p className="one-muted">Nobody yet. Both of you see each other&apos;s name, college, LinkedIn, GitHub and Discord once a request is accepted. Nothing else.</p> : c.connected.map((p) => (
            <div key={p.id} className="zing-req"><b>{p.name}</b>{p.college ? ` · ${p.college}` : ""}<div className="one-help">{p.hackathon}</div>
              <div className="zing-links"><a className="one-link" href={p.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a> <a className="one-link" href={p.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a> <span>Discord: {p.discord}</span></div>
              <ConnectControls id={p.id} kind="remove" /><ReportForm requestId={p.id} /></div>))}
          <div className="one-callout" role="note"><b>No phone number or email.</b> Connect on LinkedIn, GitHub or Discord. Phone numbers and emails are never shared.</div></section>
      </div>
      <div className="zing-gap-18" /><section className="one-card"><div className="zing-head2-title">Fair use, so nobody gets spammed</div>
        <div className="zing-row"><span>Open requests you can have</span><span className="one-muted">{LIMITS.openRequests} at a time</span></div>
        <div className="zing-row"><span>Requests you can send per day</span><span className="one-muted">{LIMITS.perDay}</span></div>
        <div className="zing-row"><span>An unanswered request</span><span className="one-muted">Expires after {LIMITS.expiryDays} days, with no reminder to them</span></div>
        <div className="zing-row"><span>After Not now</span><span className="one-muted">You cannot ask the same member again for this event</span></div>
        <div className="zing-row"><span>After a Block</span><span className="one-muted">They never see you, and you never see them</span></div>
        <div className="zing-row"><span>Reports</span><span className="one-muted">Reviewed by the club team; repeat offenders lose matching ({Object.keys(REPORT_REASONS).length} reasons to choose from)</span></div></section>
    </>
  );
}
