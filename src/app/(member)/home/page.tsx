import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { listMemberCertificates } from "@/server/certificates";
import { homeData } from "@/server/student-sessions";
import { renewalView } from "@/server/renewal-view";
import { noticeText } from "@/lib/notices";
import { FlashNotice } from "@/components/admin/chrome";
import { GraceCard } from "../../(sign-in)/chapter-block-card";
import { dayLabel, epLabel, JoinBlock, startLabel, statusLabel } from "../session-parts";

export const metadata = { title: { absolute: "Home · DOS Club One" } };

const chipFor = (s: string) => (s === "present" ? "one-badge-ok" : s === "partial" ? "one-badge-warn" : s === "registered" ? "one-badge-info" : "one-badge-muted");

// Home (canvas 06): the next session and the three areas on the left, the chapter and recent sessions on the right.
export default async function HomePage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const me = await requireMember();
  const { notice } = await searchParams;
  const [h, certs, renewal] = await Promise.all([homeData(me.memberId), listMemberCertificates(me.memberId), renewalView(me.memberId)]);
  const ready = certs.filter((c) => c.status === "ISSUED").length;
  const n = h.next;
  const week = Math.min(52, Math.max(0, h.chapter.week));
  return (
    <>
      <FlashNotice text={noticeText(notice, undefined)} dismissHref="/home" />
      {renewal.banner && renewal.state === "renew" && (
        <div className="rn-banner">
          <div className={`one-notice${renewal.banner.tone === "warn" ? " one-notice-warn" : ""}`} role={renewal.banner.tone === "warn" ? "alert" : "status"}>
            <div className="one-notice-icon" aria-hidden="true">{renewal.banner.tone === "warn" ? "!" : "i"}</div>
            <div><b>{renewal.banner.title}</b><span>{renewal.banner.body}</span></div>
          </div>
          <div className="rn-banner-btn"><Link className="one-btn rn-btn" href="/renew">Renew now</Link></div>
        </div>
      )}
      <h1>Hello, {h.name.split(" ")[0]}</h1>
      <p className="one-muted" style={{ marginTop: 4 }}>Here is your week.</p>
      {h.grace && <div className="m-gap"><GraceCard chapter={h.chapter.name} endedOn={h.grace.endedOn} daysLeft={h.grace.daysLeft} until={h.grace.until} adminEmail={h.grace.adminEmail} /></div>}
      <div className="m-home">
        <div className="m-home-col">
          <section className="one-card m-next" aria-labelledby="next-h">
            <span className="one-eyebrow" id="next-h">Next session</span>
            {n ? (
              <>
                <h2 className="m-ep"><Link href={`/sessions/${n.row.id}`}>{epLabel(n.row.episode_number, n.row.title)}</Link></h2>
                <p className="one-muted">{dayLabel(n.row.event_date, true)} · {startLabel(n.row.event_time)}{n.row.event_mode === "Online" ? " · Zoom" : n.row.event_mode ? ` · ${n.row.event_mode}` : ""}</p>
                <div className="m-gap"><JoinBlock d={n.detail} /></div>
                {n.detail.registered && n.detail.join.state !== "over" && (
                  <div className="one-notice m-gap">
                    <span className="one-notice-icon">i</span>
                    <div><b>Your join link is personal</b><span>Do not forward it. A second person using your link is flagged and removed from the call.</span></div>
                  </div>
                )}
              </>
            ) : (
              <p className="m-gap">No session is scheduled yet. New Friday sessions appear here.</p>
            )}
          </section>
          <div className="m-three">
            <section className="one-card m-small">
              <h3>Certificates</h3>
              <p>{ready === 0 ? "None yet" : `${ready} ready to download`}</p>
              {ready > 0 ? <p className="m-gap"><Link className="one-badge one-badge-ok" href="/certificates" style={{ textDecoration: "none" }}>{ready} new</Link></p> : <p className="m-gap"><Link className="one-link" href="/certificates">Open</Link></p>}
            </section>
            <section className="one-card m-small">
              <h3>Skills</h3>
              <p>Map your skills to roles</p>
              <p className="m-gap"><Link className="one-link" href="/student">Open Skills</Link></p>
            </section>
            <section className="one-card m-small">
              <h3>Hackathons</h3>
              <p>Find teams and events</p>
              <p className="m-gap"><Link className="one-badge one-badge-ok" href="/zing" style={{ textDecoration: "none" }}>Aha picks</Link></p>
            </section>
          </div>
        </div>
        <div className="m-home-col">
          <section className="one-card m-side-card">
            <span className="one-eyebrow">Chapter</span>
            <h3 style={{ fontSize: 15 }}>{h.chapter.name}</h3>
            <p>{h.chapter.validUntil ? `Valid until ${dayLabel(h.chapter.validUntil, true).replace(/^\w+ /, "")}` : "Open to every student"}</p>
            <div className="one-bar" role="progressbar" aria-label="Chapter progress" aria-valuenow={week} aria-valuemin={0} aria-valuemax={52}><span style={{ width: `${Math.round((week / 52) * 100)}%` }} /></div>
            <p className="m-small-note">Week {h.chapter.week} of 52</p>
          </section>
          <section className="one-card m-side-card">
            <span className="one-eyebrow">Recent sessions</span>
            {h.recent.length === 0 ? <p className="m-gap">Sessions you attend will appear here.</p> : (
              <ul className="m-rows m-rows-tight">
                {h.recent.map((r) => (
                  <li key={r.id}><Link href={`/sessions/${r.id}`} style={{ color: "inherit", textDecoration: "none" }}>EP {r.episode_number} · {dayLabel(r.event_date)}</Link><span className={`one-badge ${chipFor(r.status)}`}>{statusLabel(r)}</span></li>
                ))}
              </ul>
            )}
            <p className="m-gap"><Link className="one-link" href="/community">Tips and hall of fame</Link></p>
          </section>
        </div>
      </div>
    </>
  );
}
