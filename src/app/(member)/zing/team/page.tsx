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
  const when = `${dayText(chosen.startsOn.toISOString().slice(0, 10))}${chosen.format === "ONLINE" ? " · Online" : ""}`;
  const others = options.filter((o) => o.id !== chosen.id);
  return (
    <>
      {head}
      <div className="zing-two">
        <div>
          <section className="one-card zing-card-20">
            <div className="zing-cta">
              <div><div className="zing-head2-title">Looking for a team for</div><div className="one-sub">{chosen.title} · {when}</div></div>
              {!m.off && <span className="one-badge one-badge-info">{m.total} member{m.total === 1 ? "" : "s"} match this event</span>}
            </div>
            {others.length > 0 && <p className="one-sub">Change event: {others.map((o) => <Link key={o.id} className="one-link" href={`/zing/team?h=${o.id}`}>{o.title}</Link>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, " · ", x] : [x]), [])}</p>}
          </section>
          {m.off ? (
            <section className="one-card zing-gap-top"><div className="one-eyebrow">Matching is off</div><div className="zing-state-t">Team match is switched off</div><div className="one-sub">Turn it on in your zing profile and add your LinkedIn, GitHub and Discord. Nobody sees you while it is off.</div><div style={{ marginTop: 12 }}><Link className="one-btn" href="/zing/profile">Open zing profile</Link></div></section>
          ) : m.picks.length === 0 ? (
            <section className="one-card zing-gap-top"><div className="one-eyebrow">No match yet</div><div className="zing-state-t">No one matches this event yet</div><div className="one-sub">We will tell you the moment someone does. Add skills to widen your matches.</div><div style={{ marginTop: 12 }}><Link className="one-btn" href="/zing/profile">Edit skills</Link></div></section>
          ) : (
            <>
              <div className="zing-head2"><div className="zing-head2-title">Your best matches</div><div className="one-sub">Up to three teammates, shown without names. Your request goes to them for a yes or no.</div></div>
              <div className="zing-grid">{m.picks.map((c) => (
                <article key={c.token} className="one-card zing-tile">
                  <div className="zing-person">
                    <div className="zing-avatar" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg></div>
                    <div><div className="zing-person-n">{c.label}</div><div className="zing-person-s">Name and college hidden</div></div>
                  </div>
                  <div className="zing-mt12"><span className="one-badge one-badge-info">Matches {c.matched} of {c.needed} skills your team needs</span></div>
                  {c.canTake.length > 0 && <><div className="zing-can">Can take the role of</div><div className="zing-pills">{c.canTake.map((r) => <span key={r} className="one-badge one-badge-ok">{r}</span>)}</div></>}
                  {c.evidence.skills.length > 0 && <div className="zing-pills zing-mt10">{c.evidence.skills.map((k) => <span key={k} className="one-badge one-badge-info">{k}</span>)}</div>}
                  <div className="zing-gap-12" />
                  <div className="one-eyebrow">How we found them</div>
                  <div className="zing-found">
                    {c.evidence.skills.length > 0 && <div><span>SKILLS</span><span>{c.evidence.skills.join(", ")} listed on their profile</span></div>}
                    <div><span>HACKATHONS</span><span>{c.evidence.hackathons.count ? `In their accomplishments: ${c.evidence.hackathons.count}${c.evidence.hackathons.last ? `, the last in ${c.evidence.hackathons.last}` : ""}` : "None listed yet"}</span></div>
                    {c.evidence.clubSessions > 0 && <div><span>CLUB</span><span>Attended {c.evidence.clubSessions} club session{c.evidence.clubSessions === 1 ? "" : "s"}</span></div>}
                    {c.evidence.sharedInterests.length > 0 && <div><span>INTEREST</span><span>{c.evidence.sharedInterests.slice(0, 2).join(", ")}, like you</span></div>}
                  </div>
                  <div className="zing-mt14"><RequestButton hackathonId={chosen.id} token={c.token} /></div>
                </article>))}</div>
            </>
          )}
        </div>
        <div>
          <section className="one-card">
            <div className="one-eyebrow">How we analysed</div>
            {["Skills and roles they chose to share", "Hackathons listed in their Accomplishments, and how recently", "Club sessions they attended", "Interests that overlap with yours and this event's theme", "We only use people who agreed to matching"].map((t) => <div key={t} className="zing-line"><span className="zing-line-blue">›</span><span>{t}</span></div>)}
          </section>
          <div className="zing-gap-16" />
          <section className="one-card">
            <div className="one-eyebrow">How matching stays safe</div>
            {["No search, no browsing, no list of members. Only the AI suggests.", "Name and college stay hidden until they accept your request.", "LinkedIn, GitHub and Discord are shared only after they accept. Never a phone number or email.", "Nothing is matched on gender, age or looks.", "Every card has Report and Block. Reports go to the club team."].map((t) => <div key={t} className="zing-line"><span className="zing-line-green">✓</span><span>{t}</span></div>)}
          </section>
        </div>
      </div>
    </>
  );
}
