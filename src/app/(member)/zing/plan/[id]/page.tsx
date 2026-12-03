import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { hackathonPlan } from "@/server/zing";
import { ZingHead } from "../../zing-head";
import { SaveButton } from "../../save-button";
import { dayText } from "../../ui";

export const metadata = { title: { absolute: "Hackathon plan · DOS Club One" } };
const MODES: [string, string][] = [["Brainstorm ideas", "Beginner-friendly ideas"], ["Architecture and spec", "Turn an idea into a plan"], ["Pitch practice", "Rehearse and get feedback"], ["Sprint planner", "Split the hours across your team"]];

// Hackathon plan (canvas 71). Only approved events are shown; anything else is "no longer listed".
export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  const plan = /^[0-9a-f-]{36}$/i.test(id) ? await hackathonPlan(me.memberId, id) : null;
  if (!plan) {
    return (<><ZingHead title="Hackathon plan" sub="" /><section className="one-card"><h3>This hackathon is no longer listed</h3><p>It may have been removed by the club team.</p><Link className="one-btn" href="/zing">Back to Find your zing</Link></section></>);
  }
  const { event: e, card: c, ended } = plan;
  return (
    <>
      <ZingHead title="Hackathon plan" sub="Why it fits you, and what to do next." />
      <p><Link className="one-link" href="/zing">← Find your zing</Link></p>
      <div className="zing-two">
        <div>
          <section className="one-card">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><div><h2 style={{ marginTop: 0 }}>{e.title}</h2><div className="one-muted">{e.organizer}</div></div><SaveButton id={e.id} saved={c.saved} /></div>
            <div className="zing-chips"><span className="one-badge one-badge-muted">{c.formatLabel}</span><span className="one-badge">{c.regLabel}</span>{c.beginner && <span className="one-badge">Beginner-friendly</span>}</div>
            <dl className="zing-facts"><div><dt>Starts</dt><dd>{dayText(c.startsOn)}</dd></div><div><dt>Ends</dt><dd>{dayText(c.endsOn)}</dd></div><div><dt>Registration deadline</dt><dd>{c.regDeadline ? dayText(c.regDeadline) : "Not listed"}</dd></div><div><dt>Place</dt><dd>{[e.city, e.country].filter(Boolean).join(", ") || (c.format === "ONLINE" ? "Online" : "Not listed")}</dd></div><div><dt>Prize</dt><dd>{e.prizeKind === "AMOUNT" ? `${e.currency} ${Number(e.prizeValue).toLocaleString("en-IN")} cash prizes` : e.prizeKind === "NONE" ? "No cash prize" : "Cash prize not listed"}</dd></div></dl>
          </section>
          {e.description && <section className="one-card"><h3 style={{ marginTop: 0 }}>About this hackathon</h3><p style={{ whiteSpace: "pre-wrap" }}>{e.description}</p></section>}
          {e.rewards.length > 0 && <section className="one-card"><h3 style={{ marginTop: 0 }}>Prizes and rewards</h3><ul>{e.rewards.map((r) => <li key={r.id}><b>{r.label}</b>{r.details ? `: ${r.details}` : ""}</li>)}</ul><p className="one-help">Amounts are shown as announced, never converted.</p></section>}
          <section className="one-card"><h3 style={{ marginTop: 0 }}>Plan it with the Co-Pilot</h3><p className="one-help">Uses this event&apos;s published tracks and rules. It will not invent rules that are not published.</p>
            <div className="zing-modes">{MODES.map(([t, d]) => <div key={t} className="zing-mode" aria-disabled="true"><b>{t}</b><div className="one-muted">{d}</div><span className="one-badge one-badge-muted">Soon</span></div>)}</div></section>
          <section className="one-card"><h3 style={{ marginTop: 0 }}>Build your team for this event</h3><p className="one-help">Up to three suggested teammates, matched on skills and interests. Names stay hidden until they accept.</p><Link className="one-btn" href={`/zing/team?h=${e.id}`}>Find teammates</Link></section>
        </div>
        <aside>
          <section className="one-card"><div className="one-eyebrow">Why this fits you</div>{c.reasons.length ? <ul className="zing-why">{c.reasons.map((r) => <li key={r}>✓ {r}</li>)}</ul> : <p className="one-muted">Add interests in your zing profile to see why.</p>}</section>
          <section className="one-card"><div className="one-eyebrow">Next step</div><h3>Register on the official page</h3><p className="one-help">You register with the organizer. We remind you before the deadline when alerts are on.</p>
            <p><a className="one-btn" href={e.officialUrl} target="_blank" rel="noopener noreferrer">Open official page ↗</a></p><p><Link className="one-btn one-btn-ghost" href="/zing/saved">Reminder settings</Link></p></section>
          <div className="one-callout" role="note"><b>Check the organizer&apos;s rules.</b> Eligibility and deadlines can change. The official page always wins.</div>
          {ended && <div className="one-callout" role="note"><b>Registration is {c.regLabel.toLowerCase()}.</b> You can still read the plan and bookmark it for next year.</div>}
        </aside>
      </div>
    </>
  );
}
