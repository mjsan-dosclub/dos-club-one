import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { activeInterests, getZing, savedHackathons } from "@/server/zing";
import { GROUPS } from "@/server/zing-lists";
import { ZingHead } from "../zing-head";
import { dayText } from "../ui";
import { SaveButton } from "../save-button";
import { AlertSwitch, FollowChip } from "./controls";
import { todayInIndia } from "@/lib/chapter";

export const metadata = { title: { absolute: "Saved and alerts · DOS Club One" } };
const ALERTS: [string, string, string, boolean][] = [
  ["alertNewMatch", "New hackathon that matches me", "The moment one is approved", true],
  ["alertDeadline", "Deadline reminder for saved ones", "3 days and 1 day before", true],
  ["alertRequests", "Intro requests and replies", "From the team match", true],
  ["alertWeekly", "Weekly picks", "One short digest on Sunday", false],
  ["quietHours", "Quiet hours", "No pushes from 10 PM to 8 AM", true],
  ["dailyCap", "Daily limit", "At most 2 pushes a day, the rest wait for the digest", true],
];

// Saved and alerts (canvas 74). The switches are saved; sending the pushes themselves is not built yet (DC-110).
export default async function SavedPage() {
  const me = await requireMember();
  const [saved, interests, { zing, interestIds }] = await Promise.all([savedHackathons(me.memberId), activeInterests(), getZing(me.memberId)]);
  const z = zing as unknown as Record<string, boolean> | null;
  const left = (c: (typeof saved)[number]) => `${c.formatLabel} · ${c.endsOn < todayInIndia() ? "ended" : dayText(c.startsOn)}`;
  return (
    <>
      <ZingHead title="Saved and alerts" sub="Keep what you love. Hear about new ones that fit, never too often." />
      <div className="zing-saved">
        <div>
          <section className="one-card zing-card-24">
            <div className="zing-head2-title">Saved hackathons</div>
            <div className="one-sub">Your shortlist. We remind you before each deadline.</div>
            <div className="zing-gap-6" />
            {saved.length === 0 ? <div className="zing-saved-row"><div><div className="zing-state-t">No bookmarks yet</div><div className="one-sub">Tap the bookmark on any hackathon to keep it here.</div></div><Link className="one-btn" href="/zing">Find your zing</Link></div> : saved.map((c) => (
              <div key={c.id} className="zing-saved-row">
                <div><div className="zing-saved-t">{c.title}</div><div className="zing-saved-d">{left(c)}</div></div>
                <div className="zing-saved-act"><span className={c.regStatus === "OPEN" ? "one-badge one-badge-ok" : c.regStatus === "UPCOMING" ? "one-badge one-badge-info" : "one-badge one-badge-muted"}>{c.regLabel}</span><SaveButton id={c.id} saved={c.saved} /></div>
              </div>))}
          </section>
          <div className="zing-gap-16" />
          <section className="one-card zing-card-24">
            <div className="zing-head2-title">Interests you follow</div>
            <div className="one-sub">Follow a theme or tech and every new matching hackathon is pushed to you.</div>
            {GROUPS.filter(([g]) => g !== "LEVEL").map(([g, label]) => <div key={g}><div className="zing-gap-12" /><div className="one-eyebrow">{label}</div><div className="zing-interest-chips">{interests.filter((i) => i.group === g).map((i) => <FollowChip key={i.id} id={i.id} name={i.name} on={interestIds.includes(i.id)} />)}</div></div>)}
          </section>
        </div>
        <div>
          <section className="one-card zing-card-24">
            <div className="zing-head2-title">Push alerts</div>
            <div className="one-sub">You are in charge. Turn any of these off at any time.</div>
            <div className="zing-gap-6" />
            {ALERTS.map(([k, t, d, def]) => <AlertSwitch key={k} k={k} title={t} hint={d} on={z ? z[k]! : def} />)}
          </section>
        </div>
      </div>
    </>
  );
}
