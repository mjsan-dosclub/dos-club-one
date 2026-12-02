import { notFound } from "next/navigation";
import { Breadcrumb, EventTabs } from "@/components/admin/chrome";
import { attendanceReport } from "@/server/event-attendance";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../ui";
import { AttendanceTop, when } from "../attendance/attendance-top";
import { DuplicateRow } from "../attendance/row-forms";
import { ReviewRow } from "./review-row";

export const metadata = { title: { absolute: "Needs review · DOS Club One" } };

// People in the Zoom report who could not be matched to a registration (OSF "Needs review"): same top as Meeting attendance, then the review list.
export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  let r;
  try { r = await attendanceReport(Number(id), {}, me); } catch (e) { if (e instanceof HttpError && e.status === 404) notFound(); throw e; }
  return (
    <>
      <Breadcrumb items={[["Past events", "/events/past"], ["Needs review"]]} />
      <PageHead title={`Episode ${r.episode.episode_number} · Needs review`} sub={r.episode.title ?? ""} />
      <EventTabs id={id} active="review" reviewCount={r.unmatched.length} />
      <AttendanceTop episodeId={Number(id)} r={r} />
      <section className="one-card rv-card">
        <h3 style={{ marginTop: 0 }}>Participants needing review ({r.unmatched.length})</h3>
        <p className="one-help">Link genuine rejoin sessions to the same registration to combine time. Overlapping join intervals count once. Only mark a record duplicate when it should contribute no additional time. Names are never matched automatically.</p>
        {r.unmatched.length === 0 && <p className="one-help">Nothing needs review. Every person in the report is matched to a registration.</p>}
        {r.unmatched.map((p) => <ReviewRow key={p.id} episodeId={Number(id)} p={p} registrations={r.registration_options} others={r.unmatched.filter((o: { id: string }) => o.id !== p.id)} />)}
        <details className="rv-dups">
          <summary><b>Excluded duplicate records ({r.excluded_duplicates.length})</b></summary>
          {r.excluded_duplicates.map((p) => <DuplicateRow key={p.id} episodeId={Number(id)} p={p} />)}
        </details>
      </section>
      <details className="one-card" style={{ marginTop: 16 }}>
        <summary><b>Attendance audit history</b></summary>
        {r.audit.length === 0 && <p className="one-help">Nothing recorded yet.</p>}
        {r.audit.map((a) => <p key={a.id} className="one-help">{when(a.created_at)} · {a.action} · {a.detail}</p>)}
      </details>
    </>
  );
}
