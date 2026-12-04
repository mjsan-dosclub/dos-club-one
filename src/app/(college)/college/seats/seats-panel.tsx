"use client";
import { useActionState, useMemo, useState, useTransition } from "react";
import { PAGE_SIZES, pageWindow, showing } from "@/lib/pagination";
import type { SeatRow } from "@/server/seats";
import { addStudentAction, copyAllAction, copyInviteAction, fixEmailAction, importCsvAction, removeAction, revokeAction, type ActionState, type ImportState } from "./actions";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;
const BADGE = { active: ["one-badge-ok", "Active"], invited: ["one-badge-info", "Invited"], bounced: ["one-badge-danger", "Bounced"] } as const;

export function SeatsPanel({ seats, canAdd }: { seats: SeatRow[]; canAdd: boolean }) {
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [impState, impAction, impBusy] = useActionState<ImportState, FormData>(importCsvAction, {});
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [find, setFind] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(10);
  const [addState, addAction, addBusy] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const r = await addStudentAction(prev, fd);
    if (r.ok) {
      setNote({ kind: "ok", text: r.message ?? "Student added." });
      setAdding(false);
    }
    return r;
  }, {});

  const filtered = useMemo(() => {
    const f = find.trim().toLowerCase();
    return seats.filter((x) => (!f || `${x.name} ${x.email}`.toLowerCase().includes(f)) && (!statusFilter || x.status === statusFilter));
  }, [seats, find, statusFilter]);
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const cur = Math.min(page, pages);
  const shown = filtered.slice((cur - 1) * size, cur * size);

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setManual(null);
      setNote({ kind: "ok", text: done });
    } catch {
      setManual(text); // clipboard blocked: show the text so it can be copied by hand
      setNote({ kind: "ok", text: "Copy the message below." });
    }
  }
  const run = (fn: () => Promise<ActionState>, after?: (r: ActionState) => void) =>
    start(async () => {
      const r = await fn();
      if (r.error) setNote({ kind: "error", text: r.error });
      else if (r.message && !r.text) setNote({ kind: "ok", text: r.message });
      after?.(r);
    });

  return (
    <>
      <div className="seat-toolbar">
        <button className="one-btn" type="button" onClick={() => setAdding((v) => !v)} disabled={!canAdd} aria-expanded={adding}>Add student</button>
        <button className="one-btn one-btn-ghost" type="button" onClick={() => setImporting((v) => !v)} disabled={!canAdd} aria-expanded={importing}>Import CSV</button>
        <button className="one-btn one-btn-ghost" type="button" disabled={pending} onClick={() => run(copyAllAction, (r) => r.text && copy(r.text, r.message ?? "Copied."))}>Copy all pending invites</button>
      </div>
      {!canAdd && <div className="one-help" style={{ marginTop: -8, marginBottom: 12 }}>New students cannot be added: no free seat, or the chapter has ended.</div>}

      {adding && (
        <form action={addAction} className="one-card" style={{ maxWidth: 640, marginBottom: 16 }} noValidate>
          <div className="one-grid-2">
            <div className="one-field">
              <label htmlFor="stu-name">Name<Req /></label>
              <input id="stu-name" name="name" className="one-input" required autoComplete="off" aria-invalid={!!addState.fieldErrors?.name} />
              {addState.fieldErrors?.name && <div className="one-error">{addState.fieldErrors.name}</div>}
            </div>
            <div className="one-field">
              <label htmlFor="stu-email">Email<Req /></label>
              <input id="stu-email" name="email" type="email" className="one-input" required autoComplete="off" aria-invalid={!!addState.fieldErrors?.email} />
              {addState.fieldErrors?.email && <div className="one-error">{addState.fieldErrors.email}</div>}
            </div>
          </div>
          {addState.error && !addState.fieldErrors?.email && !addState.fieldErrors?.name && <div role="alert" className="one-error" style={{ marginTop: 8 }}>{addState.error}</div>}
          <div className="one-actions">
            <button className="one-btn" type="submit" disabled={addBusy}>{addBusy ? "Adding…" : "Add and send invite"}</button>
            <button className="one-btn one-btn-ghost" type="button" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </form>
      )}

      {importing && (
        <form action={impAction} className="one-card" style={{ maxWidth: 640, marginBottom: 16 }}>
          <label htmlFor="csv-file" style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>CSV file<Req /></label>
          <input id="csv-file" name="file" type="file" accept=".csv,text/csv" className="one-input" required aria-describedby="csv-help" />
          <div id="csv-help" className="one-help">First row must be <span className="one-mono">name,email</span>. At most 500 rows and 200 KB. Each new student gets an invite email, up to your free seats. Our email plan sends 100 emails a day; if some are not sent, use Copy all pending invites.</div>
          {impState.error && <div role="alert" className="one-error" style={{ marginTop: 8 }}>{impState.error}</div>}
          <div className="one-actions">
            <button className="one-btn" type="submit" disabled={impBusy}>{impBusy ? "Importing…" : "Import students"}</button>
            <button className="one-btn one-btn-ghost" type="button" onClick={() => setImporting(false)}>Close</button>
          </div>
          {impState.done && (
            <div role="status" style={{ marginTop: 14 }}>
              <div className="one-notice"><div className="one-notice-icon" aria-hidden="true">i</div><div><b>{impState.done.added} student{impState.done.added === 1 ? "" : "s"} added, {impState.done.emailsSent} invite email{impState.done.emailsSent === 1 ? "" : "s"} sent.</b>{impState.done.emailsSent < impState.done.added && <span>Some emails were not sent. Use Copy all pending invites for those students.</span>}</div></div>
              {impState.done.skipped.length > 0 && (
                <div style={{ marginTop: 10, fontSize: 13 }}>
                  <b>{impState.done.skipped.length} row{impState.done.skipped.length === 1 ? "" : "s"} skipped</b>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{impState.done.skipped.slice(0, 20).map((k) => <li key={k.line}>Line {k.line}: {k.message}</li>)}</ul>
                  {impState.done.skipped.length > 20 && <div className="one-help">Showing the first 20.</div>}
                </div>
              )}
            </div>
          )}
        </form>
      )}

      <div aria-live="polite">
        {note && <div role={note.kind === "error" ? "alert" : "status"} className={`one-notice${note.kind === "error" ? " one-notice-danger" : ""}`} style={{ marginBottom: 12 }}><div className="one-notice-icon" aria-hidden="true">{note.kind === "error" ? "!" : "i"}</div><div><b>{note.text}</b></div></div>}
        {manual && <textarea className="seat-copybox" readOnly value={manual} onFocus={(e) => e.currentTarget.select()} aria-label="Message to copy" style={{ marginBottom: 12 }} />}
      </div>

      <div className="fl" role="search" aria-label="Filters">
        <div className="fl-main">
          <div className="fl-search"><label htmlFor="seat-find" className="sr-only">Search students</label><input id="seat-find" className="one-input" placeholder="Name or email" value={find} onChange={(e) => { setFind(e.target.value); setPage(1); }} /></div>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => { setFind(""); setStatusFilter(""); setPage(1); }}>Reset filters</button>
          <a className="one-btn one-btn-ghost" href="/college/seats/export">Download CSV</a>
        </div>
        <details className="fl-more" open={!!statusFilter}>
          <summary>More filters{statusFilter ? " (in use)" : ""}</summary>
          <div className="fl-grid"><div className="one-field"><label htmlFor="seat-status">Status</label>
            <select id="seat-status" className="one-input" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}><option value="">All students</option><option value="active">Active</option><option value="invited">Invited</option><option value="bounced">Bounced</option></select></div></div>
        </details>
      </div>

      <div className="dt" role="table" aria-label="Students and invites">
        <div className="dt-row dt-head seat-row" role="row"><div role="columnheader">S.NO.</div><div role="columnheader">Student</div><div role="columnheader">Email</div><div role="columnheader">Status</div><div role="columnheader">Action</div></div>
        {filtered.length === 0 && <div className="dt-empty" role="row">{seats.length === 0 ? "No students yet. Add the first student to send an invite." : "No students match."}</div>}
        {shown.map((s, i) => (
          <SeatLine key={s.id} index={(cur - 1) * size + i + 1} seat={s} busy={pending} onCopy={(id) => run(() => copyInviteAction(id), (r) => r.text && copy(r.text, "Invite message copied."))} onRevoke={(id) => run(() => revokeAction(id))} onRemove={(id) => run(() => removeAction(id))} onFix={(id, email) => run(() => fixEmailAction(id, email))} />
        ))}
      </div>
      <nav className="pg" aria-label="Pages">
        <span className="one-sub">{showing(cur, size, filtered.length)}</span>
        <span className="pg-group"><span className="one-sub">Per page</span>{PAGE_SIZES.map((n) => <button key={n} type="button" className={`pg-n${n === size ? " pg-on" : ""}`} onClick={() => { setSize(n); setPage(1); }}>{n}</button>)}</span>
        <span className="pg-group">
          <button type="button" className="pg-n" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Previous</button>
          {pageWindow(cur, pages).map((n, i) => (n === "…" ? <span key={`g${i}`} className="one-muted">…</span> : <button key={n} type="button" className={`pg-n${n === cur ? " pg-on" : ""}`} onClick={() => setPage(n)}>{n}</button>))}
          <button type="button" className="pg-n" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next</button>
        </span>
      </nav>
    </>
  );
}

function SeatLine({ index, seat, busy, onCopy, onRevoke, onRemove, onFix }: { index: number; seat: SeatRow; busy: boolean; onCopy: (id: string) => void; onRevoke: (id: string) => void; onRemove: (id: string) => void; onFix: (id: string, email: string) => void }) {
  const [mode, setMode] = useState<null | "revoke" | "remove" | "fix">(null);
  const [email, setEmail] = useState(seat.email);
  const [cls, label] = BADGE[seat.status];
  return (
    <div className="dt-row seat-row" role="row">
      <div role="cell" className="one-muted">{index}</div>
      <div role="cell"><div className="dt-person"><span className="dt-avatar" aria-hidden="true">{(seat.name.trim()[0] ?? "?").toUpperCase()}</span><b>{seat.name}</b></div></div>
      <div role="cell" style={{ wordBreak: "break-all" }}>{seat.email}</div>
      <div role="cell"><span className={`one-badge ${cls}`}>{label}</span></div>
      <div role="cell" className="seat-actions">
        {mode === "fix" ? (
          <form className="seat-inline" onSubmit={(e) => { e.preventDefault(); onFix(seat.id, email); setMode(null); }}>
            <input className="one-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label={`New email for ${seat.name}`} required />
            <button className="one-btn" type="submit" disabled={busy}>Save and resend</button>
            <button className="one-btn one-btn-ghost" type="button" onClick={() => setMode(null)}>Cancel</button>
          </form>
        ) : mode === "revoke" || mode === "remove" ? (
          <span className="seat-inline">
            <span className="one-sub">{mode === "remove" ? `Remove ${seat.name}?` : `Revoke ${seat.name}'s invite?`}</span>
            <button className="one-btn one-btn-danger" type="button" disabled={busy} onClick={() => { (mode === "remove" ? onRemove : onRevoke)(seat.id); setMode(null); }}>{mode === "remove" ? "Yes, remove" : "Yes, revoke"}</button>
            <button className="one-btn one-btn-ghost" type="button" onClick={() => setMode(null)}>Cancel</button>
          </span>
        ) : seat.status === "active" ? (
          <button className="one-btn one-btn-ghost" type="button" onClick={() => setMode("remove")}>Remove</button>
        ) : seat.status === "bounced" ? (
          <>
            <button className="one-btn one-btn-ghost" type="button" onClick={() => setMode("fix")}>Fix email</button>
            <button className="one-btn one-btn-link" type="button" onClick={() => setMode("revoke")}>Revoke</button>
          </>
        ) : (
          <>
            <button className="one-btn" type="button" disabled={busy} onClick={() => onCopy(seat.id)}>Copy invite message</button>
            <button className="one-btn one-btn-link" type="button" onClick={() => setMode("revoke")}>Revoke</button>
          </>
        )}
      </div>
    </div>
  );
}
