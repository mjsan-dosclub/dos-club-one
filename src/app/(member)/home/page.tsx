import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { listNudges } from "@/server/nudges";
import { homeData } from "@/server/student-sessions";
import { noticeText } from "@/lib/notices";
import { FlashNotice } from "@/components/admin/chrome";
import { NudgeList } from "./nudge-list";
import { PushToggle } from "./push-toggle";
import { dayLabel, epLabel, JoinBlock, startLabel, statusLabel } from "../session-parts";

export const metadata = { title: { absolute: "Home · DOS Club One" } };

export default async function HomePage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const me = await requireMember();
  const { notice } = await searchParams;
  const [h, nudges] = await Promise.all([homeData(me.memberId), listNudges(me.memberId)]);
  const n = h.next;
  return (
    <>
      <FlashNotice text={noticeText(notice, undefined)} dismissHref="/home" />
      <h1>Hello, {h.name.split(" ")[0]}</h1>
      <p className="one-muted">Here is your week.</p>
      <div className="m-grid">
        <NudgeList nudges={nudges} />
        {process.env.VAPID_PUBLIC_KEY && <PushToggle publicKey={process.env.VAPID_PUBLIC_KEY} />}
        <section className="one-card m-wide" aria-labelledby="next-h">
          <span className="one-badge one-badge-info" id="next-h">Next session</span>
          {n ? (
            <>
              <h3><Link href={`/sessions/${n.row.id}`}>{epLabel(n.row.episode_number, n.row.title)}</Link></h3>
              <p>{dayLabel(n.row.event_date, true)} · {startLabel(n.row.event_time)}{n.row.event_mode === "Online" ? " · Zoom" : n.row.event_mode ? ` · ${n.row.event_mode}` : ""}</p>
              <div className="m-gap"><JoinBlock d={n.detail} /></div>
              {n.detail.registered && n.detail.join.state !== "over" && <p className="m-note"><strong>Your join link is personal</strong> Please do not share it.</p>}
            </>
          ) : (
            <p className="m-gap">No session is scheduled yet. New Friday sessions appear here.</p>
          )}
        </section>
        <section className="one-card">
          <span className="one-badge one-badge-info">Skills</span>
          <h3>Map your skills to roles</h3>
          <p className="m-gap"><Link className="one-link" href="/student">Open My skills</Link></p>
        </section>
        <section className="one-card">
          <span className="one-badge one-badge-muted">Hackathons</span>
          <h3>Find teams and events</h3>
          <p>Coming in Jan</p>
        </section>
        <section className="one-card">
          <span className="one-badge one-badge-muted">Chapter</span>
          <h3>{h.chapter.name}</h3>
          <p>{h.chapter.validUntil ? `Valid until ${dayLabel(h.chapter.validUntil, true).replace(/^\w+ /, "")}` : "Open to every student"}</p>
          <p className="m-gap"><strong>Week {h.chapter.week} of 52</strong></p>
        </section>
        <section className="one-card m-wide">
          <span className="one-badge one-badge-muted">Recent sessions</span>
          {h.recent.length === 0 ? <p className="m-gap">Sessions you attend will appear here.</p> : (
            <ul className="m-list">
              {h.recent.map((r) => (
                <li key={r.id}><Link href={`/sessions/${r.id}`}>EP {r.episode_number} · {dayLabel(r.event_date)}</Link><span>{statusLabel(r)}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
