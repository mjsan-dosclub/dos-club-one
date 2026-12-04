import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/server/member-auth";
import { getSession } from "@/server/student-sessions";
import { noticeText } from "@/lib/notices";
import { FlashNotice } from "@/components/admin/chrome";
import { dayLabel, epLabel, JoinBlock, startLabel, statusLabel } from "../../session-parts";
import { safeHref } from "@/lib/student-sessions";

export const metadata = { title: { absolute: "Event · DOS Club One" } };

type Material = { title?: unknown; url?: unknown };

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  const { notice } = await searchParams;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const d = await getSession(me.memberId, Number(id));
  if (!d) notFound();
  const materials = (Array.isArray(d.lounge?.materials) ? (d.lounge!.materials as Material[]) : []).filter((m) => typeof m.title === "string" && safeHref(m.url));
  return (
    <>
      <FlashNotice text={noticeText(notice, undefined)} dismissHref={`/sessions/${d.id}`} />
      <h1>{epLabel(d.episode_number, d.title)}</h1>
      <p className="one-muted">{dayLabel(d.event_date, true)}{startLabel(d.event_time) ? ` · ${startLabel(d.event_time)}` : ""}{d.event_mode === "Online" ? " · Zoom" : ""}</p>
      {d.upcoming && <div className="m-gap"><JoinBlock d={d} /></div>}
      {d.upcoming && d.registered && d.join.state !== "over" && <div className="one-notice m-gap"><span className="one-notice-icon">i</span><div><b>Your join link is personal</b><span>Do not forward it. A second person using your link is flagged and removed from the call.</span></div></div>}
      <div className="m-detail">
        <div className="m-home-col">
          <section className="one-card">
            <span className="one-eyebrow">Public recap</span>
            {d.recap ? d.recap.split(/\n{2,}/).map((p, i) => <p className="m-recap" key={i}>{p}</p>) : <p className="m-recap">The recap will appear here after the session.</p>}
          </section>
          {!d.upcoming && (
            <section className="one-card">
              <span className="one-eyebrow">Attendee lounge</span>
              {d.lounge ? (
                <>
                  <p className="m-gap"><span className="one-badge one-badge-ok">Open to you · you were present</span></p>
                  <h3 style={{ marginTop: 14 }}>Speaker notes and takeaways</h3>
                  <p className="one-muted" style={{ marginTop: 2 }}>Notes shared by the team after the session.</p>
                  {d.lounge.notes && d.lounge.notes.split(/\n{2,}/).map((p, i) => <p className="m-gap" key={i}>{p}</p>)}
                  <div className="one-actions">
                    {safeHref(d.lounge.recording_url) && <a className="one-btn one-btn-ghost" href={safeHref(d.lounge.recording_url)!} target="_blank" rel="noopener noreferrer">Recording</a>}
                    {materials.map((m, i) => <a key={i} className="one-btn one-btn-ghost" href={safeHref(m.url)!} target="_blank" rel="noopener noreferrer">{String(m.title)}</a>)}
                  </div>
                </>
              ) : <p className="m-gap">The lounge is open to students who were in the session.</p>}
            </section>
          )}
        </div>
        <div className="m-home-col">
          {d.attendance && (
            <section className="one-card">
              <span className="one-eyebrow">Your attendance</span>
              <h2 className="m-att-min">{Math.round(d.attendance.minutes)} minutes</h2>
              <p className="m-gap"><span className={`one-badge ${d.attendance.status === "present" ? "one-badge-ok" : d.attendance.status === "partial" ? "one-badge-warn" : "one-badge-muted"}`}>{statusLabel({ status: d.attendance.status, minutes: d.attendance.minutes }).split(" · ")[0]}</span></p>
              {d.attendance.certificate === "download" && <p className="m-gap"><Link className="one-btn one-btn-block" href="/certificates">Download certificate</Link></p>}
            </section>
          )}
          <section className="one-card">
            <span className="one-eyebrow">Speaker</span>
            <div className="m-speaker">
              <span className="one-avatar m-speaker-av" aria-hidden="true">{(d.speaker.name ?? "T").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
              <div><strong>{d.speaker.name ?? "To be announced"}</strong>{d.speaker.designation && <div className="one-muted">{d.speaker.designation}</div>}</div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
