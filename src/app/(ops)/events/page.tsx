import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { noticeText } from "@/lib/notices";
import { dashboardData } from "@/server/events";
import { pushStats } from "@/server/push";
import { requirePageAdmin } from "@/server/page-auth";
import { parseQuery } from "./ui";

export const metadata = { title: { absolute: "Dashboard · DOS Club One" } };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Fri 4 Dec, 7:00 PM": the date is a plain calendar day (IST), the time is the start of the slot. */
const when = (iso: string, time: string | null) => {
  if (!iso) return "No date";
  const d = new Date(`${iso}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${time ? `, ${time.split("-")[0]!.trim()}` : ""}`;
};

// Board 23: the Super Admin Dashboard. Attention banner, five totals, Upcoming workshops, Recently registered.
export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const [d, push] = await Promise.all([dashboardData(me), pushStats(me)]);
  const tiles: [string, number][] = [["Total registrations", d.totals.registrations], ["Total episodes created", d.totals.episodes], ["Subscribers", push.browsers], ["Welcome messages sent", push.welcomeSent], ["Mobile devices", push.appInstalls]];
  const n = d.failed.length;
  return (
    <div className="sd-page">
      <div className="sd-head">
        <div>
          <h1>Dashboard</h1>
          <div className="one-sub">Plan the next workshop and follow new registrations.</div>
        </div>
        <div className="sd-actions">
          <Link className="one-btn one-btn-ghost" href="/push">Push notifications</Link>
          <Link className="one-btn" href="/events/new">Create episode</Link>
          <Link className="one-btn one-btn-ghost" href="/events">Refresh data</Link>
        </div>
      </div>
      <FlashNotice text={noticeText(q.notice, q.ep)} dismissHref="/events" />

      {n > 0 && (
        <div className="sd-attn" role="status">
          <div className="one-notice one-notice-warn">
            <div className="one-notice-icon" aria-hidden>!</div>
            <div>
              <b>{n === 1 ? "1 thing needs you" : `${n} things need you`}</b>
              <span>{d.failed.map((f) => `EP ${f.episode_number} has ${f.count} ${f.count === 1 ? "student" : "students"} whose Zoom registration failed.`).join(" ")} Open the attendees list to retry.</span>
            </div>
          </div>
        </div>
      )}

      <div className="sd-tiles">
        {tiles.map(([k, v]) => (
          <div className="one-card sd-tile" key={k}><div className="one-eyebrow">{k}</div><div className="sd-num">{v.toLocaleString("en-IN")}</div></div>
        ))}
      </div>

      <section className="one-card sd-card" aria-labelledby="up-h">
        <div className="sd-card-head">
          <h2 id="up-h">Upcoming workshops</h2>
          <Link className="sd-link" href="/events/past">Past events →</Link>
        </div>
        <div className="sd-table">
          <div className="sd-row sd-th"><div>Episode</div><div>Date and time</div><div>Registered</div><div>Status</div><div /></div>
          {d.upcoming.length === 0 && <div className="sd-empty">No upcoming events. Create the next Friday session.</div>}
          {d.upcoming.map((e) => {
            const open = e.is_registration_open !== false;
            const sub = [e.is_test ? "Test event" : null, e.event_mode, e.is_active === false ? "Inactive" : null].filter(Boolean).join(" · ");
            return (
              <div className="sd-row" key={e.id}>
                <div><b>EP {e.episode_number} · {e.title}</b>{sub && <div className="sd-sub">{sub}</div>}</div>
                <div>{when(e.event_date, e.event_time)}</div>
                <div>{e.registration_count}</div>
                <div><span className={`one-badge ${open ? "one-badge-ok" : "one-badge-muted"}`}>{open ? "Registration enabled" : "Registration closed"}</span>{e.is_silent && <> <span className="one-badge one-badge-muted">Silent</span></>}</div>
                <div className="sd-row-actions">
                  <Link className="one-btn one-btn-ghost" href={`/events/${e.id}/roster`}>Attendees</Link>{" "}
                  <Link className="one-btn one-btn-ghost" href={`/events/${e.id}/attendance`}>Attendance</Link>{" "}
                  <Link className="one-btn one-btn-link" href={`/events/${e.id}/edit`}>Edit</Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="sd-gap" />
      <section className="one-card sd-card" aria-labelledby="rc-h">
        <h2 id="rc-h">Recently registered</h2>
        <div className="one-sub">Latest 5 registrations across all workshops</div>
        {d.recent.length === 0 && <div className="sd-empty">No registrations yet.</div>}
        {d.recent.map((r, i) => (
          <div className="sd-recent" key={`${r.student_id}-${i}`}>
            <span>{r.student_id ? <Link href={`/contacts/${r.student_id}`}><b>{r.full_name}</b></Link> : <b>{r.full_name}</b>} · {r.college ?? "No college"}</span>
            <span className="sd-sub">#{r.episode_number}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
