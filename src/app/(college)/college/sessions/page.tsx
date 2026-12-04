import Link from "next/link";
import { dayLabel } from "@/lib/student-sessions";
import { listCollegeSessions, sessionsQuery } from "@/server/college-sessions";
import { PAGE_STEP } from "@/lib/college-students";
import { requireCollegeAdmin } from "@/server/page-auth";

export const metadata = { title: { absolute: "Sessions · DOS Club One" } };

const KIND = { upcoming: ["one-badge-info", "Upcoming"], held: ["one-badge-ok", "Held"], pending: ["one-badge-muted", "Report pending"] } as const;

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ n?: string }> }) {
  const me = await requireCollegeAdmin();
  const sp = await searchParams;
  const q = sessionsQuery.safeParse({ n: sp.n ? Number(sp.n) : undefined });
  const n = q.success ? q.data.n : PAGE_STEP;
  const v = await listCollegeSessions(me, { n });
  const dash = "—";
  return (
    <div className="cs-page">
      <div className="cs-head">
        <div>
          <h1>Sessions</h1>
          <div className="one-sub">Every Friday session. Counts are for your students only.</div>
        </div>
        <div className="seat-actions"><a className="one-btn one-btn-ghost" href="/college/sessions-export">Download CSV</a></div>
      </div>
      <div className="cs-gap" />
      {v.total === 0 ? (
        <div className="one-card cs-state"><div className="one-eyebrow">No sessions yet</div><div>No sessions have run</div><p>Your first session appears here after the chapter starts.</p></div>
      ) : (
        <div className="cs-table" role="table" aria-label="Sessions">
          <div className="cs-row cs-row-sessions cs-th" role="row"><div role="columnheader">Session</div><div role="columnheader">Date</div><div role="columnheader">Status</div><div role="columnheader">Present</div><div role="columnheader">Partial</div><div role="columnheader">Absent</div><div role="columnheader">Pending</div><div role="columnheader" /></div>
          {v.rows.map((r) => {
            const [cls, label] = KIND[r.kind];
            return (
              <div key={r.id} className="cs-row cs-row-sessions" role="row">
                <div role="cell"><b>{r.title}</b></div>
                <div role="cell">{dayLabel(r.date)}</div>
                <div role="cell"><span className={`one-badge ${cls}`}>{label}</span></div>
                <div role="cell">{r.kind === "held" ? r.counts!.present : dash}</div>
                <div role="cell">{r.kind === "held" ? r.counts!.partial : dash}</div>
                <div role="cell">{r.kind === "held" ? r.counts!.absent : dash}</div>
                <div role="cell">{r.counts ? r.counts.pending : dash}</div>
                <div role="cell">{r.kind !== "upcoming" && <Link className="one-btn one-btn-ghost" href={`/college/sessions/${r.id}`}>View</Link>}</div>
              </div>
            );
          })}
          <div className="cs-foot"><span>Showing {v.rows.length} of {v.total}</span>{v.rows.length < v.total && <Link className="one-btn one-btn-ghost" href={`/college/sessions?n=${n + PAGE_STEP}`} scroll={false}>Load {PAGE_STEP} more</Link>}</div>
        </div>
      )}
      <div className="cs-note"><div className="one-notice"><div className="one-notice-icon" aria-hidden="true">i</div><div><b>Pending means Zoom has not sent its report yet</b><span>Absent is set only after the report arrives. A student counts as Present from 30 minutes. The certificate is issued from 40 minutes.</span></div></div></div>
    </div>
  );
}
