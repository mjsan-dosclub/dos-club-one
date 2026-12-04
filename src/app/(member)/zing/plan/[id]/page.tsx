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
    return (<><ZingHead title="" sub="" /><section className="one-card zing-card-18"><div className="one-eyebrow">Not found</div><h3 className="zing-state-t">This hackathon is no longer listed</h3><p className="zing-pf-sub">It may have been removed by the club team.</p><Link className="one-btn" href="/zing">Back to Find your zing</Link></section></>);
  }
  const { event: e, card: c, ended } = plan;
  return (
    <>
      <ZingHead title="" sub="" />
      <div className="zing-back"><Link href="/zing">&larr; Find your zing</Link></div>
      <div className="zing-two">
        <div className="zing-pl-col">
          <section className="one-card zing-pl-hero">
            <div className="zing-banner zing-banner-hero">{c.bannerUrl ? <img src={c.bannerUrl} alt="" /> : null}</div>
            <div className="zing-pl-head"><div><h1 className="zing-pl-title">{e.title}</h1><div className="zing-pl-org">{e.organizer}</div></div><SaveButton id={e.id} saved={c.saved} /></div>
            <div className="zing-chips zing-chips-12"><span className="one-badge one-badge-muted">{c.formatLabel}</span><span className={c.regStatus === "OPEN" ? "one-badge one-badge-ok" : "one-badge one-badge-info"}>{c.regLabel}</span>{c.beginner && <span className="one-badge one-badge-info">Beginner-friendly</span>}</div>
            <dl className="zing-facts zing-facts-18"><div><dt>Starts</dt><dd>{dayText(c.startsOn)}</dd></div><div><dt>Ends</dt><dd>{dayText(c.endsOn)}</dd></div><div><dt>Registration deadline</dt><dd>{c.regDeadline ? dayText(c.regDeadline) : "Not listed"}</dd></div><div><dt>Place</dt><dd>{[e.city, e.country].filter(Boolean).join(", ") || (c.format === "ONLINE" ? "Online" : "Not listed")}</dd></div><div><dt>Prize</dt><dd>{e.prizeKind === "AMOUNT" ? `${e.currency} ${Number(e.prizeValue).toLocaleString("en-IN")} cash prizes` : e.prizeKind === "NONE" ? "No cash prize" : "Cash prize not listed"}</dd></div></dl>
          </section>
          {e.description && <section className="one-card zing-card-24 zing-pl-text"><h3>About this hackathon</h3><p style={{ whiteSpace: "pre-wrap" }}>{e.description}</p></section>}
          {e.rewards.length > 0 && <section className="one-card zing-card-24 zing-pl-text"><h3>Prizes and rewards</h3><ul>{e.rewards.map((r) => <li key={r.id}><b>{r.label}</b>{r.details ? `: ${r.details}` : ""}</li>)}</ul><p>Amounts are shown as announced, never converted.</p></section>}
          <section className="one-card zing-card-24"><div className="zing-pf-t">Plan it with the Co-Pilot</div><p className="zing-pf-sub">Uses this event&apos;s published tracks and rules. It will not invent rules that are not published.</p>
            <div className="zing-modes">{MODES.map(([t, d]) => <div key={t} className="zing-mode" aria-disabled="true"><b>{t}</b><div>{d}</div></div>)}</div></section>
          <section className="one-card zing-card-24 zing-pl-team"><div><div className="zing-pf-t">Build your team for this event</div><p className="zing-pf-sub">Up to three suggested teammates, matched on skills and interests. Names stay hidden until they accept.</p></div><Link className="one-btn" href={`/zing/team?h=${e.id}`}>Find teammates</Link></section>
        </div>
        <aside className="zing-pl-col">
          <section className="one-card"><div className="one-eyebrow">Why this fits you</div>{c.reasons.length ? <div className="zing-why zing-why-10">{c.reasons.map((r) => <div key={r}><span>✓</span><span>{r}</span></div>)}</div> : <p className="one-muted zing-mt-10">Add interests in your zing profile to see why.</p>}<p className="zing-pf-sub zing-mt-12">Based on your zing profile.</p></section>
          <section className="one-card"><div className="one-eyebrow">Next step</div><div className="zing-pl-next">Register on the official page</div><p className="zing-pf-sub">You register with the organizer. We remind you before the deadline when alerts are on.</p>
            <div className="zing-pl-btns"><a className="one-btn" href={e.officialUrl} target="_blank" rel="noopener noreferrer">Open official page ↗</a><Link className="one-btn one-btn-ghost" href="/zing/saved">Reminder settings</Link></div></section>
          <div className="one-notice one-notice-warn" role="note"><span className="one-notice-icon" aria-hidden="true">!</span><div className="zing-pf-info"><b>Check the organizer&apos;s rules</b><span>Eligibility and deadlines can change. The official page always wins.</span></div></div>
          {ended && <div className="one-notice one-notice-warn" role="note"><span className="one-notice-icon" aria-hidden="true">!</span><div className="zing-pf-info"><b>Registration is {c.regLabel.toLowerCase()}</b><span>You can still read the plan and bookmark it for next year.</span></div></div>}
        </aside>
      </div>
    </>
  );
}
