import Link from "next/link";
import { notFound } from "next/navigation";
import { roster } from "@/server/events";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../../ui";
import { AddParticipant } from "../../add-participant";
import { RosterActions } from "./roster-actions";

export const metadata = { title: { absolute: "Attendees · DOS Club One" } };

const fields: FilterField[] = [
  { key: "search", label: "Search attendees", placeholder: "Name, email or phone" },
  { key: "college", label: "College", placeholder: "College contains…" },
  { key: "department", label: "Department", placeholder: "Department contains…" },
  { key: "year", label: "Year of study", options: [["", "All years"], ...["1", "2", "3", "4", "5", "6"].map((n): [string, string] => [n, `Year ${n}`]), ["Passed Out", "Passed out"]] },
  { key: "member", label: "DOS club membership", options: [["", "All attendees"], ["Yes", "Members"], ["No", "Non-members"]] },
  { key: "whatsapp", label: "WhatsApp event updates", options: [["", "All preferences"], ["opted_in", "Opted in"], ["declined", "Declined"], ["not_recorded", "Not recorded"], ["withdrawn", "Withdrawn"]] },
  { key: "zoom", label: "Zoom registration", options: [["", "All statuses"], ["zoom_managed", "Registered with Zoom"], ["not_sent", "Not registered"], ["pending", "Pending"], ["failed", "Failed"], ["rate_limited", "Waiting for Zoom limit"]] },
  { key: "from", label: "Registered from (IST)", type: "date" },
  { key: "to", label: "Registered to (IST)", type: "date" },
  { key: "sort", label: "Sort", options: [["", "Newest first"], ["oldest", "Oldest first"], ["name", "Name A to Z"], ["name_desc", "Name Z to A"], ["college", "College A to Z"], ["college_desc", "College Z to A"]] },
];
const ZM: Record<string, string> = { zoom_managed: "Registered with Zoom", not_sent: "Not registered", pending: "Pending", failed: "Failed", rate_limited: "Waiting for Zoom limit" };
const WA: Record<string, string> = { opted_in: "Opted in", declined: "Declined", not_recorded: "Not recorded", withdrawn: "Withdrawn" };

export default async function RosterPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const q = parseQuery(await searchParams);
  let r, error: string | null = null;
  try { r = await roster(Number(id), q, me); } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again.";
  }
  const policy = r?.episode.policy;
  const exportParams = Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page");
  const exportQuery = new URLSearchParams(exportParams).toString();
  return (
    <>
      <PageHead title={r ? `Episode ${r.episode.episode_number} · Attendees` : "Attendees"} sub={r?.episode.title ?? ""}>
        <Link className="one-btn one-btn-ghost" href={policy?.past || policy?.archived ? "/events/past" : "/events"}>Back</Link>
      </PageHead>
      <p className="one-help" style={{ marginBottom: 12 }}>WhatsApp opt-ins cover this event only. A phone number in the roster is not permission to message.</p>
      <FilterBar fields={fields} q={q} action={`/events/${id}/roster`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      {r && (
        <div className="seat-actions" style={{ margin: "12px 0" }}>
          <a className="one-btn one-btn-ghost" href={`/events/${id}/roster/export${exportQuery ? `?${exportQuery}` : ""}`}>Download matching attendees (CSV)</a>
          <a className="one-btn one-btn-ghost" href={`/events/${id}/roster/export?${new URLSearchParams({ ...Object.fromEntries(exportParams), kind: "whatsapp" }).toString()}`}>Download WhatsApp opt-in list (CSV)</a>
          {(policy?.past || policy?.archived) && <Link className="one-btn one-btn-ghost" href={`/events/${id}/attendance`}>Attendance</Link>}
          {!policy?.archived && <AddParticipant episodeId={Number(id)} />}
        </div>
      )}
      {r && (
        <div style={{ marginTop: 16 }}>
          <div className="ops-table" role="table" aria-label="Attendees">
            <div className="ops-row ev-roster ops-head" role="row">
              <div role="columnheader">Student</div><div role="columnheader">College and course</div><div role="columnheader">Registered</div><div role="columnheader">WhatsApp</div><div role="columnheader">Zoom</div><div role="columnheader">Actions</div>
            </div>
            {r.data.length === 0 && <div className="ops-empty" role="row">No registrations match.</div>}
            {r.data.map((s) => (
              <div className="ops-row ev-roster" role="row" key={s.registration_id}>
                <div role="cell"><b>{s.full_name}</b><br /><span className="one-muted">{s.email}</span><br /><span className="one-mono one-muted">{s.country_code}{s.whatsapp_number}</span></div>
                <div role="cell">{s.college}<br /><span className="one-muted">{[s.degree, s.department, s.year_of_study].filter(Boolean).join(" · ")}</span></div>
                <div role="cell">{s.registered_at ? new Date(s.registered_at).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "—"}</div>
                <div role="cell">{WA[s.whatsapp_status]}</div>
                <div role="cell">{ZM[s.zoom_status]}{s.zoom_error && <><br /><span className="one-muted">{s.zoom_error}</span></>}</div>
                <div role="cell"><RosterActions episodeId={r.episode.id} registrationId={s.registration_id} studentId={s.student_id} canWithdraw={s.whatsapp_status === "opted_in"} canRemove={r.episode.policy.can_delete} canRetryZoom={!!r.episode.zoom_meeting_id && r.episode.event_mode === "Online" && s.zoom_status !== "zoom_managed"} /></div>
              </div>
            ))}
          </div>
          <Pager page={r} base={`/events/${id}/roster`} q={q} />
        </div>
      )}
    </>
  );
}
