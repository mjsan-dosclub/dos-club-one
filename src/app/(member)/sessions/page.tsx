import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { listSessions } from "@/server/student-sessions";
import { noticeText } from "@/lib/notices";
import { FlashNotice } from "@/components/admin/chrome";
import type { CertificateColumn } from "@/lib/student-sessions";
import { dayLabel, epLabel, RegisterButton, statusLabel } from "../session-parts";

export const metadata = { title: { absolute: "Events · DOS Club One" } };

const CERT: Record<CertificateColumn, string> = {
  download: "Download",
  dash: "—",
  eligible: "Not issued yet",
  needs_40: "Needs 40 min",
  waiting: "Waiting for Zoom report",
  none_under_40: "No certificate under 40 min",
};

const chipFor = (s: string) => (s === "present" ? "one-badge-ok" : s === "partial" ? "one-badge-warn" : s === "registered" ? "one-badge-info" : "one-badge-muted");

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const me = await requireMember();
  const { notice } = await searchParams;
  const rows = await listSessions(me.memberId);
  return (
    <>
      <FlashNotice text={noticeText(notice, undefined)} dismissHref="/sessions" />
      <h1 className="m-h1-lg">Events</h1>
      <p className="one-muted">Sessions you are invited to.</p>
      <div className="one-card m-table m-gap" role="table" aria-label="Your sessions">
        <div className="m-tr m-th" role="row">
          <span role="columnheader">Session</span><span role="columnheader">Date</span><span role="columnheader">Status</span><span role="columnheader">Certificate</span>
        </div>
        {rows.length === 0 && <p className="m-note-empty">No sessions yet. New Friday sessions appear here.</p>}
        {rows.map((r) => (
          <div className="m-tr" role="row" key={r.id}>
            <span role="cell"><Link className="m-ep-link" href={`/sessions/${r.id}`}>{epLabel(r.episode_number, r.title)}</Link></span>
            <span role="cell">{dayLabel(r.event_date)}</span>
            <span role="cell">
              {r.registered || !r.upcoming ? <span className={`one-badge ${chipFor(r.status)}`}>{statusLabel(r)}</span> : r.can_register ? <RegisterButton episode={r.id} /> : <span className="one-muted">Closed</span>}
            </span>
            <span role="cell">{r.certificate === "download" ? <Link className="one-btn one-btn-ghost" href="/certificates">Download</Link> : r.certificate === "dash" ? "—" : <span className="one-muted">{CERT[r.certificate]}</span>}</span>
          </div>
        ))}
      </div>
      <div className="one-notice m-gap">
        <span className="one-notice-icon">i</span>
        <div><b>How attendance is counted</b><span>40 minutes or more: Present and a certificate. 30 to 39: Present. 10 to 29: Partial. Under 10: Absent. Pending means Zoom has not sent its report yet.</span></div>
      </div>
    </>
  );
}
