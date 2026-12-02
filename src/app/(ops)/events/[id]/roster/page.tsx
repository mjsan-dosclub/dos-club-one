import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, EventTabs } from "@/components/admin/chrome";
import { DataTable, PersonCell, type Column } from "@/components/admin/data-table";
import { roster, type RosterRow } from "@/server/events";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { AddParticipant } from "../../add-participant";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../../ui";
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
  const withKind = (kind?: string) => `/events/${id}/roster/export?${new URLSearchParams(kind ? [...exportParams, ["kind", kind]] : exportParams).toString()}`;
  const columns: Column<RosterRow>[] = [
    { header: "Attendee", width: "2fr", sort: { asc: "name", desc: "name_desc" }, render: (s) => <PersonCell name={s.full_name} href={`/contacts/${s.student_id}`} sub={s.email} /> },
    { header: "Registered (IST)", width: "1.2fr", sort: { asc: "oldest", desc: "newest" }, render: (s) => (s.registered_at ? new Date(s.registered_at).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "—") },
    { header: "Academic info / College", width: "2fr", sort: { asc: "college", desc: "college_desc" }, render: (s) => (<>{[s.degree, s.department].filter(Boolean).join(" · ")}<div className="one-muted dt-sub">{[s.college, s.year_of_study].filter(Boolean).join(" · ")}</div></>) },
    { header: "Contact", width: "1.4fr", render: (s) => (<>{[s.country_code, s.whatsapp_number].filter(Boolean).join(" ")}<div className="one-muted dt-sub">WhatsApp: {WA[s.whatsapp_status]}</div></>) },
    { header: "Interests & club", width: "1.4fr", render: (s) => (<>{s.is_dos_club_member === "Yes" ? <span className="one-badge one-badge-ok">DOS Member</span> : <span className="one-badge one-badge-muted">Not a Member</span>}{s.excited_topic && <div className="one-muted dt-sub">Topic: {s.excited_topic}</div>}</>) },
    { header: "Zoom", width: "1.2fr", render: (s) => (<>{ZM[s.zoom_status]}{s.zoom_error && <div className="one-muted dt-sub">{s.zoom_error}</div>}</>) },
    { header: "Actions", width: "1.8fr", render: (s) => <RosterActions episodeId={r!.episode.id} registrationId={s.registration_id} studentId={s.student_id} canWithdraw={s.whatsapp_status === "opted_in"} canRemove={r!.episode.policy.can_delete} canRetryZoom={!!r!.episode.zoom_meeting_id && r!.episode.event_mode === "Online" && s.zoom_status !== "zoom_managed"} /> },
  ];
  return (
    <>
      <Breadcrumb items={[[policy?.past || policy?.archived ? "Past events" : "Events", policy?.past || policy?.archived ? "/events/past" : "/events"], ["Attendees"]]} />
      <PageHead title={r ? `Episode ${r.episode.episode_number} · Attendees` : "Attendees"} sub={r?.episode.title ?? ""}>
        {r && !policy?.archived && <AddParticipant episodeId={Number(id)} />}
        {r && <a className="one-btn one-btn-ghost" href={withKind()}>Export matching attendees CSV</a>}
        {r && <a className="one-btn one-btn-ghost" href={withKind("whatsapp")}>Export WhatsApp opt-ins</a>}
      </PageHead>
      <EventTabs id={id} active="attendees" reviewCount={r?.review_count ?? 0} />
      <p className="one-help" style={{ marginBottom: 12 }}>WhatsApp opt-ins cover this event only. Export the opt-in list for event reminders; a phone number in the full roster is not permission to message.</p>
      <FilterBar fields={fields} q={q} action={`/events/${id}/roster`} exportHref={withKind()} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      {r && (
        <>
          <DataTable columns={columns} rows={r.data} getKey={(s) => s.registration_id} startIndex={(r.page - 1) * r.page_size} caption="Attendees" empty="No registrations match." base={`/events/${id}/roster`} q={q} sort={q.sort ?? "newest"} />
          <Pager page={r} base={`/events/${id}/roster`} q={q} />
        </>
      )}
      {r && <p className="one-help"><Link href={`/events/${id}/attendance`}>Meeting attendance</Link> shows who joined the Zoom session.</p>}
    </>
  );
}
