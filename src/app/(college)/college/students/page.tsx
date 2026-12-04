import { collegeStudentsQuery, listCollegeStudents, PAGE_STEP } from "@/server/college-students";
import { requireCollegeAdmin } from "@/server/page-auth";
import { StudentsView } from "./students-view";

export const metadata = { title: { absolute: "Students · DOS Club One" } };

type Sp = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Sp> }) {
  const me = await requireCollegeAdmin();
  const sp = await searchParams;
  const parsed = collegeStudentsQuery.safeParse({
    q: one(sp.q) || undefined,
    status: one(sp.status) || undefined,
    flag: one(sp.flag) === "1" ? true : undefined,
    n: one(sp.n) ? Number(one(sp.n)) : undefined,
  });
  const q = parsed.success ? parsed.data : { n: PAGE_STEP };
  const data = await listCollegeStudents(me, q);
  const keep = new URLSearchParams();
  if (q.q) keep.set("q", q.q);
  if (q.status) keep.set("status", q.status);
  if (q.flag) keep.set("flag", "1");
  return (
    <div className="cs-page">
      <div className="cs-head">
        <div>
          <h1>Students</h1>
          <div className="one-sub">Everyone in your chapter, with the effort each one is putting in. Private notes are never shown.</div>
        </div>
        <div className="seat-actions">
          <a className="one-btn one-btn-ghost" href={`/college/students/export?${keep.toString()}`}>Export CSV</a>
        </div>
      </div>
      <div className="cs-gap" />
      <StudentsView data={data} query={{ q: q.q ?? "", status: q.status ?? "", flag: !!q.flag, n: q.n }} />
    </div>
  );
}
