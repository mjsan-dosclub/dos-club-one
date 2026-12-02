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
      {d.upcoming && d.registered && d.join.state !== "over" && <p className="m-note m-gap"><strong>Your join link is personal</strong> Please do not share it.</p>}
      <div className="m-grid m-gap">
        <section className="one-card m-wide">
          <span className="one-badge one-badge-muted">Public recap</span>
          {d.recap ? d.recap.split(/\n{2,}/).map((p, i) => <p className="m-gap" key={i}>{p}</p>) : <p className="m-gap">The recap will appear here after the session.</p>}
        </section>
        {d.attendance && (
          <section className="one-card">
            <span className="one-badge one-badge-muted">Your attendance</span>
            <h3>{Math.round(d.attendance.minutes)} minutes</h3>
            <p>{statusLabel({ status: d.attendance.status, minutes: d.attendance.minutes })}</p>
            {d.attendance.certificate === "download" && <p className="m-gap"><Link className="one-btn" href="/certificates">Download certificate</Link></p>}
          </section>
        )}
        <section className="one-card">
          <span className="one-badge one-badge-muted">Speaker</span>
          <h3>{d.speaker.name ?? "To be announced"}</h3>
          {d.speaker.designation && <p>{d.speaker.designation}</p>}
        </section>
        {!d.upcoming && (
          <section className="one-card m-wide">
            <span className="one-badge one-badge-muted">Attendee lounge</span>
            {d.lounge ? (
              <>
                <p className="m-gap"><span className="one-badge one-badge-ok">Open to you · you were present</span></p>
                {d.lounge.notes && d.lounge.notes.split(/\n{2,}/).map((p, i) => <p className="m-gap" key={i}>{p}</p>)}
                <ul className="m-list">
                  {safeHref(d.lounge.recording_url) && <li><a href={safeHref(d.lounge.recording_url)!} target="_blank" rel="noopener noreferrer">Recording</a></li>}
                  {materials.map((m, i) => <li key={i}><a href={safeHref(m.url)!} target="_blank" rel="noopener noreferrer">{String(m.title)}</a></li>)}
                </ul>
              </>
            ) : <p className="m-gap">The lounge is open to students who were in the session.</p>}
          </section>
        )}
      </div>
    </>
  );
}
