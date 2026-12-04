import Link from "next/link";
import { db } from "@/lib/db";
import { requireMember } from "@/server/member-auth";
import { ahaPicks, getZing } from "@/server/zing";
import { ZingHead } from "./zing-head";
import { HackTile } from "./ui";

export const metadata = { title: { absolute: "Find your zing · DOS Club One" } };

// Aha picks (canvas 69): interest-first, every card says why; the full list is not a page here (a catalogue was rejected, DC-098).
export default async function ZingHome() {
  const me = await requireMember();
  const { zing, interestIds } = await getZing(me.memberId);
  const [mine, picks] = await Promise.all([interestIds.length ? db.interest.findMany({ where: { id: { in: interestIds } }, select: { id: true, name: true } }) : [], ahaPicks(me.memberId)]);
  return (
    <>
      <ZingHead title="Find your zing" sub="Hackathons picked for what you care about, and people who complement you." />
      <section className="one-card zing-card-20" aria-labelledby="zi">
        <div className="zing-interests">
          <div className="zing-interests-main">
            <div className="one-eyebrow" id="zi">Your interests</div>
            {mine.length ? <div className="zing-interest-chips">{mine.map((i) => <span key={i.id} className="zing-interest-chip">✓ {i.name}</span>)}</div> : null}
          </div>
          <div className="zing-actions"><Link className="one-btn one-btn-ghost" href="/zing/profile">{mine.length ? "Edit interests" : "Choose interests"}</Link></div>
        </div>
      </section>
      <div className="zing-head2"><div className="zing-head2-title">Aha picks</div><div className="one-sub">The ones that make you say: this is what I was looking for. Ranked by your interests and travel, and every card says why.</div></div>
      {mine.length === 0 ? (
        <section className="one-card"><div className="one-eyebrow">No interests yet</div><div className="zing-state-t">Tell us what lights you up</div><div className="one-sub">Pick a few interests and we will find hackathons made for you.</div><div style={{ marginTop: 12 }}><Link className="one-btn" href="/zing/profile">Choose interests</Link></div></section>
      ) : picks.length === 0 ? (
        <section className="one-card"><div className="one-eyebrow">No match right now</div><div className="zing-state-t">Nothing fits this week</div><div className="one-sub">We will push you the moment a new hackathon matches. Add more interests to see more.</div><div style={{ marginTop: 12 }}><Link className="one-btn one-btn-ghost" href="/zing/profile">Edit interests</Link></div></section>
      ) : (
        <div className="zing-grid">{picks.map((c, i) => <HackTile key={c.id} c={c} index={i} />)}</div>
      )}
      <div className="zing-gap-22" />
      <section className="one-card" aria-labelledby="fh">
        <div className="zing-first">
          <div><div className="zing-head2-title" id="fh">Your first hackathon, in three small steps</div><div className="one-sub">No pressure. Most people join with a team they met here.</div></div>
          <span className="one-badge one-badge-muted">Step 1 of 3</span>
        </div>
        <div className="zing-steps3">
          <div className="zing-step zing-step-on"><div className="zing-step-n">STEP 1</div><div className="zing-step-t">Save one that excites you</div><div className="zing-step-d">Tap the bookmark on any card.</div></div>
          <div className="zing-step"><div className="zing-step-n">STEP 2</div><div className="zing-step-t">Meet your team</div><div className="zing-step-d">Send a request to up to three matches.</div></div>
          <div className="zing-step"><div className="zing-step-n">STEP 3</div><div className="zing-step-t">Practise your pitch</div><div className="zing-step-d">Rehearse with the Co-Pilot, then register.</div></div>
        </div>
      </section>
      <div className="zing-gap-16" />
      <section className="one-card" aria-labelledby="pc">
        <div className="zing-cta">
          <div><div className="zing-head2-title" id="pc">People who complement you</div><div className="one-sub">See how many members match this event. Names stay hidden until they accept.</div></div>
          <Link className="one-btn" href="/zing/team">Open team match</Link>
        </div>
        {zing?.removedAt && <p className="one-muted">Team match is switched off for your account.</p>}
      </section>
      <div className="zing-gap-14" />
      <div className="zing-links-row">
        <Link className="one-btn one-btn-ghost" href="/zing/saved">Saved and alerts</Link>
      </div>
    </>
  );
}
