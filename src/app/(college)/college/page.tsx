import { formatDay } from "@/lib/format-time";
import { collegeOverview } from "@/server/college-overview";
import { requireCollegeAdmin } from "@/server/page-auth";

export const metadata = { title: { absolute: "Overview · DOS Club One" } };

export default async function OverviewPage() {
  const me = await requireCollegeAdmin();
  const o = await collegeOverview(me);
  const end = new Date(`${o.endsOn}T00:00:00Z`);
  const att = o.attendance;
  const stats: [string, string, string][] = [
    ["Seats used", `${o.seats.used} / ${o.seats.total}`, `${o.seats.free} ${o.seats.free === 1 ? "seat" : "seats"} free`],
    ["Invites pending", String(o.invitesPending), "Sent, not yet claimed"],
    ["Avg. attendance", att.percent == null ? "—" : `${att.percent}%`, att.sessions === 0 ? "No sessions yet" : att.sessions === 1 ? "Last session" : `Last ${att.sessions} sessions`],
    ["Review flags", String(o.flagged), "Possible account sharing"],
  ];
  const attention = o.flagged > 0 || o.invitesPending > 0;
  return (
    <div className="cs-page">
      <h1 className="cl-h1">{o.chapterName}</h1>
      <div className="one-sub co-sub">Chapter valid until {formatDay(end)} {end.getUTCFullYear()} &middot; Week {o.week} of 52</div>
      <div className="co-gap" />
      <div className="co-stats">
        {stats.map(([label, n, sub]) => <div className="one-card" key={label}><div className="one-eyebrow">{label}</div><div className="co-n">{n}</div><div className="one-sub">{sub}</div></div>)}
      </div>
      <div className="co-gap" />
      <div className="co-cols">
        <div className="one-card">
          <div className="one-eyebrow">Last sessions</div>
          {o.lastSessions.length === 0 && <div className="co-empty"><b>No sessions have run</b><br />Your first session appears here after the chapter starts.</div>}
          {o.lastSessions.map((r) => (
            <div className="co-line" key={r.id}>
              <span><b>{r.title}</b></span>
              <span>{r.kind === "held" ? `${r.counts!.present} present · ${r.counts!.partial} partial · ${r.counts!.absent} absent` : "Report pending"}</span>
            </div>
          ))}
        </div>
        <div className="one-card">
          <div className="one-eyebrow">Needs attention</div>
          {attention ? (
            <div className="co-att">
              {o.flagged > 0 && <div className="one-notice one-notice-warn"><div className="one-notice-icon" aria-hidden="true">!</div><div><b>{o.flagged} {o.flagged === 1 ? "student" : "students"} flagged</b><span>Same account used from two cities within an hour.</span></div></div>}
              {o.invitesPending > 0 && <div className="one-notice"><div className="one-notice-icon" aria-hidden="true">i</div><div><b>{o.invitesPending} {o.invitesPending === 1 ? "invite" : "invites"} unclaimed</b><span>Resend or copy the message again.</span></div></div>}
            </div>
          ) : <div className="co-empty">Nothing needs attention.</div>}
        </div>
      </div>
    </div>
  );
}
