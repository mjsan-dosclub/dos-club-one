import Link from "next/link";
import { requireMember } from "@/server/member-auth";
import { listSessions } from "@/server/student-sessions";
import { noticeText } from "@/lib/notices";
import { FlashNotice } from "@/components/admin/chrome";
import { DataTable } from "@/components/admin/data-table";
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

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const me = await requireMember();
  const { notice } = await searchParams;
  const rows = await listSessions(me.memberId);
  return (
    <>
      <FlashNotice text={noticeText(notice, undefined)} dismissHref="/sessions" />
      <h1>Events</h1>
      <p className="one-muted">Sessions you are invited to.</p>
      <div className="m-gap">
        <DataTable
          caption="Your sessions" base="/sessions" q={{}} rows={rows} getKey={(r) => r.id} empty="No sessions yet. New Friday sessions appear here." serial={false}
          columns={[
            { header: "Session", width: "2.4fr", render: (r) => <Link className="dt-name" href={`/sessions/${r.id}`}>{epLabel(r.episode_number, r.title)}</Link> },
            { header: "Date", width: "1fr", render: (r) => dayLabel(r.event_date) },
            { header: "Status", width: "1.3fr", render: (r) => (r.registered || !r.upcoming ? statusLabel(r) : r.can_register ? <RegisterButton episode={r.id} /> : <span className="one-muted">Closed</span>) },
            { header: "Certificate", width: "1.4fr", render: (r) => (r.certificate === "download" ? <Link className="dt-name" href="/certificates">Download</Link> : CERT[r.certificate]) },
          ]}
        />
      </div>
      <p className="m-note m-gap"><strong>How attendance is counted</strong> 40 minutes or more: Present and a certificate. 30 to 39: Present. 10 to 29: Partial. Under 10: Absent. Pending means Zoom has not sent its report yet.</p>
    </>
  );
}
