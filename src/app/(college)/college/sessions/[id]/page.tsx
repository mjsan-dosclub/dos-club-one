import Link from "next/link";
import { notFound } from "next/navigation";
import { PAGE_STEP } from "@/lib/college-students";
import { dayLabel } from "@/lib/student-sessions";
import { detailQuery, getCollegeSession, minutesLabel } from "@/server/college-sessions";
import { HttpError } from "@/server/http";
import { requireCollegeAdmin } from "@/server/page-auth";

export const metadata = { title: { absolute: "Session · DOS Club One" } };

type Sp = Record<string, string | undefined>;
const BADGE = { present: ["one-badge-ok", "Present"], partial: ["one-badge-warn", "Partial"], absent: ["one-badge-danger", "Absent"], pending: ["one-badge-muted", "Pending"] } as const;

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Sp> }) {
  const me = await requireCollegeAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const eid = Number(id);
  if (!Number.isInteger(eid)) notFound();
  const parsed = detailQuery.safeParse({ q: sp.q || undefined, status: sp.status || undefined, n: sp.n ? Number(sp.n) : undefined });
  const q = parsed.success ? parsed.data : { n: PAGE_STEP };
  let v;
  try {
    v = await getCollegeSession(me, eid, q);
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    throw e;
  }
  const base = `/college/sessions/${v.id}`;
  const href = (o: { q?: string; status?: string; n?: number }) => {
    const p = new URLSearchParams();
    if (o.q) p.set("q", o.q);
    if (o.status) p.set("status", o.status);
    if (o.n && o.n > PAGE_STEP) p.set("n", String(o.n));
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };
  const chip = (label: string, n: number, on: boolean, to: string) => <Link key={label} href={to} className={`cs-chip${on ? " cs-chip-on" : ""}`} aria-current={on ? "true" : undefined}>{label} {n}</Link>;
  const tiles: [number, string][] = [[v.counts.present, "Present, 30 min or more"], [v.counts.partial, "Partial, 10 to 29 min"], [v.counts.absent, "Absent, under 10 min"], [v.counts.pending, "Pending"]];
  return (
    <div className="cs-page">
      <div className="cs-head">
        <div>
          <h1>{v.title}</h1>
          <div className="one-sub">{dayLabel(v.date)} &middot; your students only</div>
        </div>
        <div className="seat-actions">
          <Link className="one-btn one-btn-ghost" href="/college/sessions">Back to sessions</Link>
          <a className="one-btn one-btn-ghost" href={`${base}/export`}>Download CSV</a>
        </div>
      </div>
      <div className="cs-gap" />
      <div className="cs-tiles">{tiles.map(([n, label]) => <div className="one-card" key={label}><div className="cs-tile-n">{n}</div><div className="one-sub">{label}</div></div>)}</div>

      {v.kind === "pending" ? (
        <div className="one-card cs-wait"><div className="one-eyebrow">{v.title}</div><div>Waiting for the Zoom report</div><p className="one-sub">All {v.students} students show Pending. Nobody is marked Absent until the report arrives.</p></div>
      ) : (
        <>
          <div className="cs-filters" role="search" aria-label="Filters">
            <form method="get" action={base}>
              {q.status && <input type="hidden" name="status" value={q.status} />}
              <label htmlFor="cs-q" className="sr-only">Search student</label>
              <input id="cs-q" name="q" className="cs-search" placeholder="Search student" defaultValue={q.q ?? ""} autoComplete="off" />
              <button type="submit" className="sr-only">Search</button>
            </form>
            {chip("All", v.students, !q.status, href({ q: q.q }))}
            {chip("Present", v.counts.present, q.status === "present", href({ q: q.q, status: "present" }))}
            {chip("Partial", v.counts.partial, q.status === "partial", href({ q: q.q, status: "partial" }))}
            {chip("Absent", v.counts.absent, q.status === "absent", href({ q: q.q, status: "absent" }))}
            {chip("Pending", v.counts.pending, q.status === "pending", href({ q: q.q, status: "pending" }))}
          </div>
          {v.students === 0 ? (
            <div className="one-card cs-state"><div className="one-eyebrow">No students yet</div><div>No active students</div><p>Students appear here after they sign in.</p></div>
          ) : v.total === 0 ? (
            <div className="one-card cs-state"><div className="one-eyebrow">No match</div><div>No student matches</div><p>Clear the search or choose All.</p><div className="cs-state-btn"><Link className="one-btn one-btn-ghost" href={base}>Clear filters</Link></div></div>
          ) : (
            <div className="cs-table" role="table" aria-label="Students in this session">
              <div className="cs-row cs-row-detail cs-th" role="row"><div role="columnheader">Student</div><div role="columnheader">Status</div><div role="columnheader">Time in session</div><div role="columnheader">Certificate</div></div>
              {v.rows.map((r) => (
                <div key={r.id} className="cs-row cs-row-detail" role="row">
                  <div role="cell"><b>{r.name}</b></div>
                  <div role="cell"><span className={`one-badge ${BADGE[r.status][0]}`}>{BADGE[r.status][1]}</span></div>
                  <div role="cell">{minutesLabel(r.seconds)}</div>
                  <div role="cell">{r.certificateId ?? "None"}</div>
                </div>
              ))}
              <div className="cs-foot"><span>Showing {v.shown} of {v.total}</span>{v.shown < v.total && <Link className="one-btn one-btn-ghost" href={href({ ...q, n: q.n + PAGE_STEP })} scroll={false}>Load {PAGE_STEP} more</Link>}</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
