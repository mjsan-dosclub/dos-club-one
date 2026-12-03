import Link from "next/link";
import { requirePageAdmin } from "@/server/page-auth";
import { hackathonOverview } from "@/server/hackathons";
import { PageHead } from "../events/ui";

export const metadata = { title: { absolute: "Hackathons overview · DOS Club One" } };

function Bars({ rows, empty }: { rows: [string, number][]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (rows.length === 0) return <p className="one-muted">{empty}</p>;
  return (
    <>
      {rows.map(([k, n]) => (
        <div key={k} className="hk-bar">
          <div><span>{k}</span><b>{n}</b></div>
          <div className="one-bar" role="presentation"><span style={{ width: `${Math.round((n / max) * 100)}%` }} /></div>
        </div>
      ))}
    </>
  );
}

// Hackathons overview (canvas 60): published event coverage. The members and feature-use cards of the canvas wait for the member features they count.
export default async function HackathonsOverview() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const o = await hackathonOverview(me);
  const stats: [string, number][] = [["Published events", o.published], ["Upcoming", o.upcoming], ["Registration open", o.registrationOpen], ["Closed", o.closed], ["Ended", o.ended]];
  return (
    <>
      <PageHead title="Hackathons overview" sub="Published event coverage.">
        {o.review > 0 && <Link className="one-btn" href="/hackathons/events?tab=review">{o.review} to review</Link>}
      </PageHead>
      <div className="hk-stats">
        {stats.map(([k, n]) => <div key={k} className="one-card"><div className="dash-k">{k}</div><b className="ev-num">{n}</b></div>)}
      </div>
      <div className="hk-two" style={{ marginTop: 16 }}>
        <section className="one-card" aria-labelledby="hk-fmt"><h3 id="hk-fmt" style={{ marginTop: 0 }}>Hackathons by format</h3><Bars rows={o.byFormat} empty="No published events yet." /></section>
        <section className="one-card" aria-labelledby="hk-loc"><h3 id="hk-loc" style={{ marginTop: 0 }}>Hackathons by location</h3><Bars rows={o.byLocation} empty="No published events yet." /></section>
      </div>
    </>
  );
}
