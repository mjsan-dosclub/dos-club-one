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
      <section className="one-card" aria-labelledby="zi">
        <h2 id="zi" style={{ marginTop: 0 }}>Your interests</h2>
        {mine.length ? <div className="zing-chips">{mine.map((i) => <span key={i.id} className="one-badge">✓ {i.name}</span>)}</div> : null}
        <p><Link className="one-link" href="/zing/profile">{mine.length ? "Edit interests" : "Choose interests"}</Link></p>
      </section>
      <h2>Aha picks</h2>
      <p className="one-muted">The ones that make you say: this is what I was looking for. Ranked by your interests and travel, and every card says why.</p>
      {mine.length === 0 ? (
        <section className="one-card"><h3>Tell us what lights you up</h3><p>Pick a few interests and we will find hackathons made for you.</p><Link className="one-btn" href="/zing/profile">Choose interests</Link></section>
      ) : picks.length === 0 ? (
        <section className="one-card"><h3>Nothing fits this week</h3><p>Add more interests to see more.</p><Link className="one-btn" href="/zing/profile">Edit interests</Link></section>
      ) : (
        <div className="zing-grid">{picks.map((c) => <HackTile key={c.id} c={c} />)}</div>
      )}
      <section className="one-card" aria-labelledby="fh">
        <h2 id="fh" style={{ marginTop: 0 }}>Your first hackathon, in three small steps</h2>
        <p className="one-muted">No pressure. Most people join with a team they met here.</p>
        <ol className="zing-steps"><li><b>Save one that excites you.</b> Tap the star on any card.</li><li><b>Meet your team.</b> Send a request to up to three matches.</li><li><b>Practise your pitch.</b> Rehearse with the Co-Pilot, then register.</li></ol>
        <p><Link className="one-btn one-btn-ghost" href="/zing/team">Open team match</Link> <Link className="one-btn one-btn-ghost" href="/zing/saved">Saved and alerts</Link></p>
        {zing?.removedAt && <p className="one-muted">Team match is switched off for your account.</p>}
      </section>
    </>
  );
}
