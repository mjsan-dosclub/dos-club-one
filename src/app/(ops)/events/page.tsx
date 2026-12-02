import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { PROGRAM_WEEKS } from "@/lib/events/time";
import { noticeText } from "@/lib/notices";
import { dashboardData } from "@/server/events";
import { requirePageAdmin } from "@/server/page-auth";
import { RegistrationToggle } from "./registration-toggle";
import { dayText, PageHead, parseQuery } from "./ui";

export const metadata = { title: { absolute: "Dashboard · DOS Club One" } };

// The events landing page, laid out like the OSF Dashboard: totals, programme progress, upcoming workshops as cards, and the newest registrations.
export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const d = await dashboardData(me);
  const week = d.week;
  return (
    <>
      <PageHead title="Dashboard" sub="Plan the next workshop and follow new registrations.">
        <Link className="one-btn one-btn-ghost" href="/events">Refresh data</Link>
        <Link className="one-btn" href="/events/new">Create event</Link>
      </PageHead>
      <FlashNotice text={noticeText(q.notice, q.ep)} dismissHref="/events" />

      <div className="dash-stats">
        <div className="one-card"><div className="dash-k">Total registrations</div><b className="ev-num">{d.totals.registrations}</b><div className="one-help">Across all events, including past</div></div>
        <div className="one-card"><div className="dash-k">Program progress</div><b className="ev-num">Week {week} / {PROGRAM_WEEKS}</b><div className="dash-bar" role="progressbar" aria-valuemin={0} aria-valuemax={PROGRAM_WEEKS} aria-valuenow={week} aria-label="Programme progress"><span style={{ width: `${(week / PROGRAM_WEEKS) * 100}%` }} /></div></div>
        <div className="one-card dash-green"><div className="dash-k">Total episodes created</div><b className="ev-num">{d.totals.episodes}</b><div className="dash-sub">Includes completed and archived events</div></div>
      </div>

      <div className="dash-cols">
        <section className="one-card dash-panel" aria-labelledby="up-h">
          <div className="dash-head">
            <div><h2 id="up-h">Upcoming workshops</h2><div className="one-help" style={{ marginTop: 2 }}>Upcoming and live sessions, nearest first</div></div>
            <span className="seat-actions"><a className="dash-link" href="/events/export?period=upcoming">Download CSV</a><Link className="dash-link" href="/events/past">Past events →</Link></span>
          </div>
          {d.upcoming.length === 0 && <p className="one-help" style={{ padding: "16px 0" }}>No upcoming events. Create the next Friday session.</p>}
          {d.upcoming.map((e) => (
            <article className="dash-ev" key={e.id}>
              <div className="dash-chips">
                <span className="dash-chip dash-chip-dark">Episode {e.episode_number}</span>
                <span className="dash-chip dash-chip-ok">{e.live ? "Live" : "Upcoming"}</span>
                {e.is_test && <span className="dash-chip dash-chip-warn">Test event</span>}
                {e.is_silent && <span className="dash-chip">Silent</span>}
              </div>
              <h3 className="dash-title"><Link href={`/events/${e.id}/roster`}>{e.title}</Link></h3>
              <div className="dash-meta">{dayText(e.event_date)} · {e.event_time} IST · {e.event_mode}</div>
              <div className="dash-meta">{e.presenter_name ? `${e.presenter_name} · ` : ""}{e.registration_count} registered</div>
              <div className="dash-foot">
                <div className="seg" role="group" aria-label={`Actions for episode ${e.episode_number}`}>
                  <Link href={`/events/${e.id}/roster`} className="seg-green">Attendees</Link>
                  <Link href={`/events/${e.id}/attendance`}>Attendance</Link>
                  <Link href={`/events/${e.id}/edit`}>Edit</Link>
                  {e.policy.can_delete && <Link href={`/events/${e.id}/trash`} className="seg-red">{e.is_test ? "Trash test" : "Delete"}</Link>}
                </div>
                <RegistrationToggle id={e.id} open={e.is_registration_open !== false} />
              </div>
            </article>
          ))}
        </section>

        <section className="one-card dash-panel" aria-labelledby="rc-h">
          <div className="dash-head"><div><h2 id="rc-h">Recently registered</h2><div className="one-help" style={{ marginTop: 2 }}>Latest 5 registrations · all workshops</div></div></div>
          {d.recent.length === 0 && <p className="one-help" style={{ padding: "16px 0" }}>No registrations yet.</p>}
          <ol className="dash-recent">
            {d.recent.map((r, i) => (
              <li key={`${r.student_id}-${i}`}>
                <span className="one-muted">{i + 1}</span>
                <span className="dash-chip dash-chip-ep">#{r.episode_number}</span>
                <div style={{ minWidth: 0 }}>
                  {r.student_id ? <Link href={`/contacts/${r.student_id}`} className="dt-name">{r.full_name}</Link> : <b>{r.full_name}</b>}
                  <div className="one-muted dt-sub">{r.college ?? "No college"}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
