"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CollegeRow, CollegeStatus, CollegeStudentDetail, CollegeStudents } from "@/server/college-students";
import { BULK_CONFIRM_ABOVE, PAGE_STEP } from "@/lib/college-students";
import { deactivateAction, reactivateAction, studentPanelAction } from "./actions";

type Query = { q: string; status: string; flag: boolean; n: number };
const BADGE: Record<CollegeStatus, [string, string]> = { active: ["one-badge-ok", "Active"], invited: ["one-badge-info", "Invited"], bounced: ["one-badge-danger", "Bounced"], deactivated: ["one-badge-muted", "Deactivated"] };
const ATT: Record<string, [string, string]> = { present: ["one-badge-ok", "Present"], partial: ["one-badge-warn", "Partial"], absent: ["one-badge-danger", "Absent"], not_synced: ["one-badge-muted", "Pending"] };
const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? n;

function href(q: { q?: string; status?: string; flag?: boolean; n?: number }) {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.status) p.set("status", q.status);
  if (q.flag) p.set("flag", "1");
  if (q.n && q.n > PAGE_STEP) p.set("n", String(q.n));
  const s = p.toString();
  return `/college/students${s ? `?${s}` : ""}`;
}

export function StudentsView({ data, query }: { data: CollegeStudents; query: Query }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [panel, setPanel] = useState<CollegeStudentDetail | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ ids: string[]; name?: string } | null>(null);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, start] = useTransition();
  const c = data.counts;

  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const open = (id: string) => start(async () => {
    setPanelError(null);
    const r = await studentPanelAction(id);
    if (r.ok) setPanel(r.student); else { setPanel(null); setPanelError(r.error); }
  });
  const ask = (ids: string[], name?: string) => { setTyped(""); setConfirm({ ids, name }); };
  const typedOk = !confirm || confirm.ids.length <= BULK_CONFIRM_ABOVE || typed === `DEACTIVATE ${confirm.ids.length}`;
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => start(async () => {
    const r = await fn();
    setNote(r.ok ? { kind: "ok", text: r.message ?? "Done." } : { kind: "error", text: r.error ?? "Could not do that." });
    if (r.ok) { setConfirm(null); setPanel(null); setPicked(new Set()); router.refresh(); }
  });

  const chip = (label: string, n: number, on: boolean, to: string) => <Link key={label} href={to} className={`cs-chip${on ? " cs-chip-on" : ""}`} aria-current={on ? "true" : undefined}>{label} {n}</Link>;

  const row = (r: CollegeRow) => {
    const on = picked.has(r.id);
    const [cls, label] = BADGE[r.status];
    return (
      <div key={r.id} className={`cs-row${on ? " cs-row-sel" : ""}`} role="row">
        <div role="cell"><button type="button" className={`cs-box${on ? " cs-box-on" : ""}`} role="checkbox" aria-checked={on} aria-label={`Select ${r.name}`} onClick={() => toggle(r.id)}>{on ? "✓" : ""}</button></div>
        <div role="cell"><div className="cs-name">{r.name}</div><div className="cs-mail">{r.email}</div></div>
        <div role="cell">{r.year ?? "—"}</div>
        <div role="cell"><span className={`one-badge ${cls}`}>{label}</span></div>
        <div role="cell">{r.attended == null ? <span className="cs-dim">Not yet joined</span> : r.held === 0 ? <span className="cs-dim">No sessions yet</span> : <>{r.attended} of {r.held} <span className="cs-pct">&middot; {r.percent}%</span></>}</div>
        <div role="cell">{r.certificates}</div>
        <div role="cell">{r.skills == null || r.skills === 0 ? "—" : r.skills}</div>
        <div role="cell">{r.flagged ? <span className="one-badge one-badge-warn">Possible account sharing</span> : <span className="cs-dim">None</span>}</div>
        <div role="cell"><button type="button" className="one-btn one-btn-ghost" onClick={() => open(r.id)} disabled={busy}>View</button></div>
      </div>
    );
  };

  return (
    <>
      <div className="cs-filters" role="search" aria-label="Filters">
        <form method="get" action="/college/students">
          {query.status && <input type="hidden" name="status" value={query.status} />}
          {query.flag && <input type="hidden" name="flag" value="1" />}
          <label htmlFor="cs-q" className="sr-only">Search by name or email</label>
          <input id="cs-q" name="q" className="cs-search" placeholder="Search by name or email" defaultValue={query.q} autoComplete="off" />
          <button type="submit" className="sr-only">Search</button>
        </form>
        {chip("All", c.all, !query.status && !query.flag, href({ q: query.q }))}
        {chip("Active", c.active, query.status === "active", href({ q: query.q, status: "active" }))}
        {chip("Invited", c.invited, query.status === "invited", href({ q: query.q, status: "invited" }))}
        {chip("Bounced", c.bounced, query.status === "bounced", href({ q: query.q, status: "bounced" }))}
        {chip("Deactivated", c.deactivated, query.status === "deactivated", href({ q: query.q, status: "deactivated" }))}
        {chip("Review flag", c.flagged, query.flag, href({ q: query.q, flag: true }))}
      </div>

      <div aria-live="polite">
        {note && <div role={note.kind === "error" ? "alert" : "status"} className={`one-notice${note.kind === "error" ? " one-notice-danger" : ""}`} style={{ marginBottom: 14 }}><div className="one-notice-icon" aria-hidden="true">{note.kind === "error" ? "!" : "i"}</div><div><b>{note.text}</b></div></div>}
        {panelError && <div role="alert" className="one-notice one-notice-danger" style={{ marginBottom: 14 }}><div className="one-notice-icon" aria-hidden="true">!</div><div><b>{panelError}</b></div></div>}
      </div>

      {picked.size > 0 && (
        <div className="cs-bar" role="region" aria-label="Selected students">
          <b>{picked.size} student{picked.size === 1 ? "" : "s"} selected</b>
          <div>
            <button type="button" className="one-btn one-btn-ghost" onClick={() => setPicked(new Set())}>Clear</button>
            <a className="one-btn one-btn-ghost" href={`/college/students/export?ids=${[...picked].join(",")}`}>Export selected</a>
            <button type="button" className="one-btn" onClick={() => ask([...picked])}>Deactivate selected</button>
          </div>
        </div>
      )}

      {data.chapterSize === 0 ? (
        <div className="one-card cs-state"><div className="one-eyebrow">No students yet</div><div>Your chapter has no students</div><p>Add students on the Seats page. They appear here after they sign in.</p><div className="cs-state-btn"><Link className="one-btn one-btn-ghost" href="/college/seats">Go to Seats</Link></div></div>
      ) : data.total === 0 ? (
        <div className="one-card cs-state"><div className="one-eyebrow">No match</div><div>No student matches</div><p>Clear the search or choose All.</p><div className="cs-state-btn"><Link className="one-btn one-btn-ghost" href="/college/students">Clear filters</Link></div></div>
      ) : (
        <div className="cs-table" role="table" aria-label="Students">
          <div className="cs-row cs-th" role="row"><div role="columnheader" /><div role="columnheader">Student</div><div role="columnheader">Year</div><div role="columnheader">Status</div><div role="columnheader">Attended</div><div role="columnheader">Certificates</div><div role="columnheader">Skills added</div><div role="columnheader">Review flag</div><div role="columnheader" /></div>
          {data.rows.map(row)}
          <div className="cs-foot"><span>Showing {data.shown} of {data.total}</span>{data.shown < data.total && <Link className="one-btn one-btn-ghost" href={href({ ...query, n: query.n + PAGE_STEP })} scroll={false}>Load {PAGE_STEP} more</Link>}</div>
        </div>
      )}

      <div className="cs-note"><div className="one-notice"><div className="one-notice-icon" aria-hidden="true">i</div><div><b>Attendance is exposure, not a skill level</b><span>Attended means the student took part in a session. A missing record shows as Pending, never Absent. Colleges cannot edit skills.</span></div></div></div>

      {panel && (
        <aside className="cs-panel" aria-label={`${panel.name} record`}>
          <div className="cs-p-top">
            <div>
              <div className="cs-p-name">{panel.name}</div>
              <div className="one-sub">{panel.email}</div>
              <div className="cs-p-badges"><span className={`one-badge ${BADGE[panel.status][0]}`}>{BADGE[panel.status][1]}</span>{panel.flagged && <span className="one-badge one-badge-warn">Possible account sharing</span>}</div>
            </div>
            <button type="button" className="one-btn one-btn-ghost" onClick={() => setPanel(null)}>Close</button>
          </div>
          <div className="cs-kv">
            <div><span>Degree and department</span><span>{panel.degreeDepartment ?? "—"}</span></div>
            <div><span>Year of study</span><span>{panel.year ?? "—"}</span></div>
            <div><span>Joined the chapter</span><span>{panel.joined}</span></div>
            <div><span>Sessions attended</span><span>{panel.held === 0 ? "No sessions yet" : <>{panel.attended} of {panel.held} &middot; {panel.percent}%</>}</span></div>
            <div><span>Certificates</span><span>{panel.certificates}</span></div>
            <div><span>Skills added</span><span>{panel.skills} &middot; {panel.verified} verified by DOS Club</span></div>
            <div><span>Hackathons</span><span>{panel.hackathons} added</span></div>
            <div><span>Profile complete</span><span>{panel.profileComplete ? "Yes" : "No"}</span></div>
            <div><span>LinkedIn</span><span>{panel.linkedin?.replace(/^https?:\/\//, "") ?? "—"}</span></div>
            <div><span>GitHub</span><span>{panel.github?.replace(/^https?:\/\//, "") ?? "—"}</span></div>
          </div>
          {panel.flagged && (
            <div className="cs-p-sec"><div className="one-notice one-notice-warn"><div className="one-notice-icon" aria-hidden="true">!</div><div><b>Review flag</b><span>The same account was used from two cities within an hour. Super Admin reviews it. You cannot clear it.</span></div></div></div>
          )}
          <div className="cs-p-sec"><div className="one-eyebrow">Attendance</div></div>
          <div className="cs-p-tbl" role="table" aria-label="Attendance">
            <div className="cs-row cs-th" role="row"><div role="columnheader">Session</div><div role="columnheader">Status</div><div role="columnheader">Date</div></div>
            {panel.attendance.length === 0 && <div className="cs-foot">No sessions have run yet.</div>}
            {panel.attendance.map((a, i) => <div className="cs-row" role="row" key={i}><div role="cell"><b>{a.session}</b></div><div role="cell"><span className={`one-badge ${ATT[a.status]?.[0] ?? "one-badge-muted"}`}>{ATT[a.status]?.[1] ?? "Pending"}</span></div><div role="cell">{a.date}</div></div>)}
          </div>
          <div className="cs-p-act">
            {panel.status === "deactivated" ? (
              <>
                <button type="button" className="one-btn one-btn-ghost" disabled={busy || !panel.canReactivate} onClick={() => run(() => reactivateAction(panel.id))}>Reactivate</button>
                {panel.reactivateNote && <span className="one-sub" style={{ alignSelf: "center" }}>{panel.reactivateNote}</span>}
              </>
            ) : (
              <button type="button" className="one-btn one-btn-ghost" onClick={() => ask([panel.id], panel.name)}>Deactivate</button>
            )}
          </div>
        </aside>
      )}

      {confirm && (
        <div className="one-scrim cs-scrim" role="presentation">
          <div className="cs-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cs-d-h">
            {confirm.ids.length === 1 ? (
              <>
                <h2 id="cs-d-h">Deactivate {confirm.name}?</h2>
                <p>{firstName(confirm.name ?? "")} loses access to One right away. You can reactivate within this term if a seat is free. The term does not restart.</p>
              </>
            ) : (
              <>
                <h2 id="cs-d-h">Deactivate {confirm.ids.length} students?</h2>
                <p>They lose access right away. You can undo this for 30 days. Super Admin is told when more than 5 are deactivated at once.</p>
                {confirm.ids.length > BULK_CONFIRM_ABOVE && (
                  <div className="one-field">
                    <label htmlFor="cs-typed">Type DEACTIVATE {confirm.ids.length} to confirm<span className="one-req"> *</span></label>
                    <input id="cs-typed" className="one-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={`DEACTIVATE ${confirm.ids.length}`} autoComplete="off" />
                  </div>
                )}
              </>
            )}
            <div className="cs-dialog-act">
              <button type="button" className="one-btn one-btn-ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button type="button" className="one-btn" disabled={busy || !typedOk} onClick={() => run(() => deactivateAction(confirm.ids, typed))}>{confirm.ids.length === 1 ? "Deactivate" : `Deactivate ${confirm.ids.length} students`}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
