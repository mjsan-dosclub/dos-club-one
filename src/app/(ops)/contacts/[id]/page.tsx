import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/admin/chrome";
import { DataTable, type Column } from "@/components/admin/data-table";
import { Pager } from "@/components/admin/pager";
import { getStudentActivity, type StudentEvent } from "@/server/student-activity";
import { requirePageAdmin } from "@/server/page-auth";
import { dayText, PageHead, parseQuery } from "../../events/ui";

export const metadata = { title: { absolute: "Student activity · DOS Club One" } };

const LABEL: Record<string, string> = { present: "Present", partial: "Partial attendance", absent: "Absent", not_synced: "Attendance not available" };

// A contact's profile (OSF "Student activity"). Opened from the name in any list. Past OSF participants stay an archive: this page only reads (DC-036, DC-047).
export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const a = await getStudentActivity(Number(id), me);
  if (!a) notFound();
  const q = parseQuery(await searchParams);
  const size = [5, 10, 25, 50].includes(Number(q.page_size)) ? Number(q.page_size) : 5;
  const page = Math.max(1, Number(q.page) || 1);
  const rows = a.events.slice((page - 1) * size, page * size);
  const s = a.student;
  const columns: Column<StudentEvent>[] = [
    { header: "Event", width: "2.4fr", render: (e) => (<><b>Episode {e.episode_number}</b><div className="one-muted dt-sub">{e.title}</div></>) },
    { header: "Date / time (IST)", width: "1.3fr", render: (e) => (<>{dayText(e.event_date)}<div className="one-muted dt-sub">{e.event_time}</div></>) },
    { header: "Attendance", width: "1.4fr", render: (e) => (<b>{LABEL[e.attendance_status]}{e.manually_adjusted && <span className="one-muted dt-sub" style={{ fontWeight: 400 }}><br />Adjusted by an admin</span>}</b>) },
    { header: "Minutes", width: "0.8fr", render: (e) => `${e.duration_estimated ? "≈ " : ""}${e.minutes}` },
    { header: "Links", width: "1.6fr", render: (e) => (<span className="seat-actions"><Link className="one-btn one-btn-ghost" href={`/events/${e.episode_id}/roster`}>Attendees</Link><Link className="one-btn one-btn-ghost" href={`/events/${e.episode_id}/attendance`}>Attendance</Link></span>) },
  ];
  const facts: [string, string | null][] = [
    ["Email", s.email], ["Phone", [s.country_code, s.whatsapp_number].filter(Boolean).join(" ") || null], ["College", s.college], ["Degree", s.degree], ["Department", s.department],
    ["Year of study", s.year_of_study], ["Gender", s.gender], ["DOS club member", s.is_dos_club_member], ["Excited about", s.excited_topic],
  ];
  return (
    <>
      <Breadcrumb items={[["Past events", "/events/past"], ["Student activity"]]} />
      <PageHead title={s.full_name ?? "Student"} sub={[s.college, s.year_of_study, s.department].filter(Boolean).join(" · ")} />
      <div className="ev-profile">
        <section className="one-card"><h3 style={{ marginTop: 0 }}>Student details</h3>
          <dl className="ops-facts">{facts.filter(([, v]) => v).map(([k, v]) => (<span key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></span>))}</dl>
          <p className="one-help">An OSF contact. Their record is kept as history; it does not give access to DOS Club One.</p>
        </section>
        <section className="one-card"><h3 style={{ marginTop: 0 }}>Participation overview</h3>
          <div className="ev-stats">
            {([["Registrations", a.summary.registrations], ["Events attended", a.summary.attended], ["Present", a.summary.present], ["Partial", a.summary.partial], ["Absent", a.summary.absent], ["Minutes on Zoom", a.summary.zoom_minutes]] as const).map(([k, v]) => (
              <div key={k}><div className="one-mono one-muted">{k}</div><b className="ev-num">{v}</b></div>
            ))}
          </div>
        </section>
      </div>
      <h2 style={{ margin: "18px 0 4px" }}>Event activity</h2>
      <p className="one-help" style={{ marginBottom: 10 }}>Newest event first. College and year are as last saved, not historical snapshots.</p>
      <DataTable columns={columns} rows={rows} getKey={(e) => e.registration_id} startIndex={(page - 1) * size} caption="Event activity" empty="No events yet." base={`/contacts/${id}`} q={q} />
      <Pager page={{ page, page_size: size, total: a.events.length }} base={`/contacts/${id}`} q={q} />
    </>
  );
}
