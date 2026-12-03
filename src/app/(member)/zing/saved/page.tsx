import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { activeInterests, getZing, savedHackathons } from "@/server/zing";
import { GROUPS } from "@/server/zing-lists";
import { ZingHead } from "../zing-head";
import { HackTile } from "../ui";
import { AlertSwitch, FollowChip } from "./controls";

export const metadata = { title: { absolute: "Saved and alerts · DOS Club One" } };
const ALERTS: [string, string, string, boolean][] = [
  ["alertNewMatch", "New hackathon that matches me", "The moment one is approved", true],
  ["alertDeadline", "Deadline reminder for saved ones", "3 days and 1 day before", true],
  ["alertRequests", "Intro requests and replies", "From the team match", true],
  ["alertWeekly", "Weekly picks", "One short digest on Sunday", false],
  ["quietHours", "Quiet hours", "No pushes from 10 PM to 8 AM", true],
  ["dailyCap", "Daily limit", "At most 2 pushes a day, the rest wait for the digest", true],
];

// Saved and alerts (canvas 74). The switches are saved; sending the pushes themselves is not built yet (DC-108).
export default async function SavedPage() {
  const me = await requireMember();
  const [saved, interests, { zing, interestIds }] = await Promise.all([savedHackathons(me.memberId), activeInterests(), getZing(me.memberId)]);
  const z = zing as unknown as Record<string, boolean> | null;
  return (
    <>
      <ZingHead title="Saved and alerts" sub="Keep what you love. Hear about new ones that fit, never too often." />
      <h2>Saved hackathons</h2>
      <p className="one-muted">Your shortlist. We remind you before each deadline.</p>
      {saved.length === 0 ? <section className="one-card"><h3>No bookmarks yet</h3><p>Tap the star on any hackathon to keep it here.</p><Link className="one-btn" href="/zing">Find your zing</Link></section> : <div className="zing-grid">{saved.map((c) => <HackTile key={c.id} c={c} showReasons={false} />)}</div>}
      <section className="one-card"><h2 style={{ marginTop: 0 }}>Interests you follow</h2><p className="one-help">Follow a theme or tech and every new matching hackathon is pushed to you.</p>
        {GROUPS.filter(([g]) => g !== "LEVEL").map(([g, label]) => <div key={g}><div className="one-eyebrow">{label}</div><div className="zing-chips">{interests.filter((i) => i.group === g).map((i) => <FollowChip key={i.id} id={i.id} name={i.name} on={interestIds.includes(i.id)} />)}</div></div>)}</section>
      <section className="one-card"><h2 style={{ marginTop: 0 }}>Push alerts</h2><p className="one-help">You are in charge. Turn any of these off at any time.</p>
        {ALERTS.map(([k, t, d, def]) => <AlertSwitch key={k} k={k} title={t} hint={d} on={z ? z[k]! : def} />)}</section>
    </>
  );
}
