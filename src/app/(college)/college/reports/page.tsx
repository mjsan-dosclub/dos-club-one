import { listCollegeSessions } from "@/server/college-sessions";
import { requireCollegeAdmin } from "@/server/page-auth";

export const metadata = { title: { absolute: "Reports · DOS Club One" } };

export default async function ReportsPage() {
  const me = await requireCollegeAdmin();
  const v = await listCollegeSessions(me, { n: 500 });
  const rows = v.rows.filter((r) => r.kind !== "upcoming");
  return (
    <div className="cs-page">
      <div className="cs-head">
        <div>
          <h1>Attendance reports</h1>
          <div className="one-sub">Per session, for your students only.</div>
        </div>
        <div className="seat-actions"><a className="one-btn one-btn-ghost" href="/college/sessions-export?past=1">Download CSV</a></div>
      </div>
      <div className="cs-gap" />
      {rows.length === 0 ? (
        <div className="one-card cs-state"><div className="one-eyebrow">No sessions yet</div><div>No sessions have run</div><p>Your first session appears here after the chapter starts.</p></div>
      ) : (
        <div className="cs-table cs-table-flat" role="table" aria-label="Attendance reports">
          <div className="cs-row cs-th" role="row"><div role="columnheader">Session</div><div role="columnheader">Present</div><div role="columnheader">Partial</div><div role="columnheader">Absent</div><div role="columnheader">Pending</div></div>
          {rows.map((r) => (
            <div className="cs-row" role="row" key={r.id}>
              <div role="cell"><b>{r.title}</b></div>
              <div role="cell">{r.kind === "held" ? r.counts!.present : "—"}</div>
              <div role="cell">{r.kind === "held" ? r.counts!.partial : "—"}</div>
              <div role="cell">{r.kind === "held" ? r.counts!.absent : "—"}</div>
              <div role="cell">{r.counts!.pending}</div>
            </div>
          ))}
        </div>
      )}
      <div className="cs-note"><div className="one-notice"><div className="one-notice-icon" aria-hidden="true">i</div><div><b>Pending means Zoom has not sent its report yet</b><span>Absent is set only after the report arrives. Time is counted to the second.</span></div></div></div>
    </div>
  );
}
