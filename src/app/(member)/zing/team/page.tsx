import Link from "next/link";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { requireMember } from "@/server/member-auth";
import { teamMatches } from "@/server/team";
import { ahaPicks, savedHackathons } from "@/server/zing";
import { ZingHead } from "../zing-head";
import { dayText } from "../ui";
import { RequestButton } from "./request-button";

export const metadata = { title: { absolute: "Find your team · DOS Club One" } };

// Find your team (canvas 72): AI-only suggestions, masked. No search, no browsing, no list of members.
export default async function TeamPage({ searchParams }: { searchParams: Promise<{ h?: string }> }) {
  const me = await requireMember();
  const { h } = await searchParams;
  const [saved, picks] = await Promise.all([savedHackathons(me.memberId), ahaPicks(me.memberId, 6)]);
  const options = [...new Map([...saved, ...picks].map((c) => [c.id, c])).values()];
  const chosen = (h && /^[0-9a-f-]{36}$/i.test(h) ? await db.hackathonEvent.findFirst({ where: { id: h, state: "APPROVED", endsOn: { gte: new Date(`${todayInIndia()}T00:00:00Z`) } } }) : null) ?? (options[0] ? await db.hackathonEvent.findFirst({ where: { id: options[0].id } }) : null);
  const head = <ZingHead title="Find your team" sub="AI shows how many members match and why. Names stay hidden until they say yes." />;
  if (!chosen) return (<>{head}<section className="one-card"><h3>Pick a hackathon first</h3><p>Save one that excites you, then come back to meet your team.</p><Link className="one-btn" href="/zing">Find your zing</Link></section></>);
  const m = await teamMatches(me.memberId, chosen.id);
  return (
    <>
      {head}
      <section className="one-card"><div className="one-eyebrow">Looking for a team for</div><h2 style={{ margin: "4px 0" }}>{chosen.title}</h2><div className="one-muted">{dayText(chosen.startsOn.toISOString().slice(0, 10))}{chosen.format === "ONLINE" ? " · Online" : ""}</div>
        {!m.off && <p><b>{m.total} member{m.total === 1 ? "" : "s"} match this event</b></p>}
        {options.length > 1 && <p className="one-help">Change event: {options.filter((o) => o.id !== chosen.id).map((o) => <Link key={o.id} className="one-link" href={`/zing/team?h=${o.id}`}>{o.title}</Link>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, " · ", x] : [x]), [])}</p>}</section>
      {m.off ? (
        <section className="one-card"><h3>Team match is switched off</h3><p>Turn it on in your zing profile and add your LinkedIn, GitHub and Discord. Nobody sees you while it is off.</p><Link className="one-btn" href="/zing/profile">Open zing profile</Link></section>
      ) : m.picks.length === 0 ? (
        <section className="one-card"><h3>No one matches this event yet</h3><p>We will tell you the moment someone does. Add skills to widen your matches.</p><Link className="one-btn" href="/zing/profile">Edit skills</Link></section>
      ) : (
        <>
          <h2>Your best matches</h2>
          <p className="one-muted">Up to three teammates, shown without names. Your request goes to them for a yes or no.</p>
          <div className="zing-grid">{m.picks.map((c) => (
            <article key={c.token} className="one-card zing-tile">
              <b>{c.label}</b><div className="one-muted">Name and college hidden</div>
              <p><b>Matches {c.matched} of {c.needed} skills your team needs</b></p>
              {c.canTake.length > 0 && <><div className="one-eyebrow">Can take the role of</div><div className="zing-chips">{c.canTake.map((r) => <span key={r} className="one-badge one-badge-muted">{r}</span>)}</div></>}
              <div className="one-eyebrow">How we found them</div>
              <ul className="zing-why">
                {c.evidence.skills.length > 0 && <li><b>Skills:</b> {c.evidence.skills.join(", ")} listed on their profile</li>}
                <li><b>Hackathons:</b> {c.evidence.hackathons.count ? `In their accomplishments: ${c.evidence.hackathons.count}${c.evidence.hackathons.last ? `, the last in ${c.evidence.hackathons.last}` : ""}` : "None listed yet"}</li>
                {c.evidence.clubSessions > 0 && <li><b>Club:</b> Attended {c.evidence.clubSessions} club session{c.evidence.clubSessions === 1 ? "" : "s"}</li>}
                {c.evidence.sharedInterests.length > 0 && <li><b>Interest:</b> {c.evidence.sharedInterests.slice(0, 2).join(", ")}, like you</li>}
              </ul>
              <RequestButton hackathonId={chosen.id} token={c.token} />
            </article>))}</div>
        </>
      )}
      <section className="one-card"><h2 style={{ marginTop: 0 }}>How matching stays safe</h2><ul className="zing-why"><li>✓ No search, no browsing, no list of members. Only the AI suggests.</li><li>✓ Name and college stay hidden until they accept your request.</li><li>✓ LinkedIn, GitHub and Discord are shared only after they accept. Never a phone number or email.</li><li>✓ Nothing is matched on gender, age or looks.</li><li>✓ Every request has Report and Block. Reports go to the club team.</li></ul><p className="one-help">We only use people who agreed to matching, from skills and roles they chose to share, hackathons in their Accomplishments, club sessions they attended and interests that overlap.</p></section>
    </>
  );
}
