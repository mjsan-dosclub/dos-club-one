import { notFound } from "next/navigation";
import { Breadcrumb, EventTabs } from "@/components/admin/chrome";
import { attendanceReport } from "@/server/event-attendance";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../ui";
import { DuplicateRow, UnmatchedRow } from "../attendance/row-forms";

export const metadata = { title: { absolute: "Needs review · DOS Club One" } };

// People in the Zoom report who could not be matched to a registration (OSF "Needs review").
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
      {r.unmatched.length === 0 ? (
        <div className="one-card">Nothing needs review. Every person in the report is matched to a registration.</div>
      ) : (
        <div className="one-card">
          <h3 style={{ marginTop: 0 }}>Unmatched guests ({r.unmatched.length})</h3>
          <p className="one-help">People in the report who could not be matched to a registration. Link a guest to a registration, add them as a participant, or exclude a repeat entry as a duplicate.</p>
          {r.unmatched.map((p) => <UnmatchedRow key={p.id} episodeId={Number(id)} p={p} registrations={r.registration_options} others={r.unmatched.filter((o: { id: string }) => o.id !== p.id)} />)}
        </div>
      )}
      {r.excluded_duplicates.length > 0 && (
        <details className="one-card" style={{ marginTop: 16 }}>
          <summary><b>Excluded duplicate records ({r.excluded_duplicates.length})</b></summary>
          {r.excluded_duplicates.map((p) => <DuplicateRow key={p.id} episodeId={Number(id)} p={p} />)}
        </details>
      )}
    </>
  );
}
