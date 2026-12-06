import { headers } from "next/headers";
import Link from "next/link";
import { getStudentPreview } from "@/server/student-admin";
import { StudentPreview } from "./student-preview";
import { notFound } from "next/navigation";
import { formatDay } from "@/lib/format-time";
import { getChapter } from "@/server/chapters";
import { requirePageAdmin } from "@/server/page-auth";
import { StatusBadge } from "../../status-badge";
import { ChapterActions } from "./chapter-actions";
import { ResetPassword } from "./reset-password";
import { DataTable, PersonCell, type Column } from "@/components/admin/data-table";
import { FilterBar, type FilterField } from "@/components/admin/filters";
import { Pager } from "@/components/admin/pager";
import { listChapterStudents, type ChapterStudent } from "@/server/chapter-students";
import { parseQuery } from "../../events/ui";

export const metadata = { title: { absolute: "Chapter · DOS Club One" } };

const fmt = (iso: string) => `${formatDay(new Date(`${iso}T00:00:00Z`))} ${new Date(`${iso}T00:00:00Z`).getUTCFullYear()}`;

// Opened from the Chapters list. The canvas has no detail screen, so this shows only what the chapter record holds.
const studentFields: FilterField[] = [
  { key: "search", label: "Search students", placeholder: "Name, email, college or mobile" },
  { key: "status", label: "Status", options: [["", "All students"], ["active", "Active"], ["invited", "Invited"], ["bounced", "Invite bounced"], ["removed", "Removed"]] },
];
const STATUS: Record<string, [string, string]> = { active: ["Active", "one-badge-ok"], invited: ["Invited", "one-badge-info"], bounced: ["Invite bounced", "one-badge-danger"], removed: ["Removed", "one-badge-muted"] };

export default async function ChapterPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const c = await getChapter(id, me);
  if (!c) notFound();
  const q = parseQuery(await searchParams);
  let st, stError: string | null = null;
  try { st = await listChapterStudents(id, q, me); } catch { stError = "Check the filters and try again."; }
  const exportQuery = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  const pvHref = (sid?: string) => {
    const p = new URLSearchParams(Object.entries({ ...q, preview: sid }).filter((e): e is [string, string] => !!e[1]));
    return `/chapters/${id}${p.size ? `?${p}` : ""}`;
  };
  const h = await headers();
  const preview = q.preview ? await getStudentPreview(q.preview, me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") }) : null;
  const columns: Column<ChapterStudent>[] = [
    { header: "Student", width: "2.2fr", sort: { asc: "name", desc: "name_desc" }, render: (m) => <PersonCell name={m.name} href={m.studentId ? pvHref(m.studentId) : `/members/${m.id}`} sub={m.email} /> },
    { header: "College / year", width: "1.8fr", render: (m) => (<>{m.college ?? "—"}<div className="one-muted dt-sub">{m.yearOfStudy ?? ""}</div></>) },
    { header: "Mobile", width: "1.2fr", render: (m) => m.mobile ?? "—" },
    { header: "Added", width: "1.1fr", sort: { asc: "joined", desc: "joined_desc" }, render: (m) => `${formatDay(new Date(m.createdAt))} ${new Date(m.createdAt).getUTCFullYear()}` },
    { header: "Status", width: "1.1fr", sort: { asc: "status", desc: "status_desc" }, render: (m) => <span className={`one-badge ${STATUS[m.status]![1]}`}>{STATUS[m.status]![0]}</span> },
  ];
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>{c.name}</h1>
          <div style={{ marginTop: 6 }}><StatusBadge status={c.status} /></div>
        </div>
        <Link className="one-btn one-btn-ghost" href="/chapters">Back to Chapters</Link>
      </div>
      <div className="one-card" style={{ maxWidth: 640 }}>
        <dl className="ops-facts">
          <dt>Seats</dt><dd>{c.seats === null ? "No limit" : `${c.seatsUsed} used of ${c.seats}`}</dd>
          {c.kind === "COLLEGE" && (
            <>
              <dt>Term</dt><dd>{fmt(c.startsOn)} – {fmt(c.endsOn)}</dd>
              <dt>College admin</dt><dd>{c.adminName}<br /><span className="one-muted">{c.adminEmail}</span></dd>
              <dt>Payment reference</dt><dd>{c.paymentRef}</dd>
            </>
          )}
        </dl>
        {c.kind === "COMMON" && (
          <div className="seat-actions"><Link className="one-btn one-btn-ghost" href={`/chapters/${c.id}/edit`}>Edit chapter</Link></div>
        )}
        {c.kind === "COLLEGE" && <ChapterActions id={c.id} name={c.name} suspended={c.suspended} />}
        {c.kind === "COLLEGE" && c.adminName && <ResetPassword chapterId={c.id} adminName={c.adminName} />}
      </div>
      <h2 style={{ margin: "20px 0 4px" }}>Students</h2>
      <p className="one-help" style={{ marginBottom: 10 }}>{c.kind === "COLLEGE" ? "Everyone added to this chapter by its college admin." : "Members who joined on their own, without a college chapter."}{st ? ` ${st.counts.active ?? 0} active · ${st.counts.invited ?? 0} invited · ${st.counts.removed ?? 0} removed.` : ""}</p>
      <FilterBar fields={studentFields} q={q} action={`/chapters/${id}`} exportHref={`/chapters/${id}/students/export${exportQuery ? `?${exportQuery}` : ""}`} />
      {stError && <div role="alert" className="one-error">{stError}</div>}
      {st && (
        <>
          <div className={preview ? "pv-split" : undefined}>
            <div>
              <DataTable columns={columns} rows={st.data} getKey={(m) => m.id} startIndex={(st.page - 1) * st.page_size} caption="Students" empty="No students yet." base={`/chapters/${id}`} q={q} sort={q.sort ?? "name"} rowClass={(m) => (preview && m.studentId === preview.id ? "pv-on" : undefined)} />
              <Pager page={st} base={`/chapters/${id}`} q={{ ...q, preview: undefined }} />
            </div>
            {preview && <StudentPreview s={preview} closeHref={pvHref(undefined)} />}
          </div>
        </>
      )}
    </>
  );
}
