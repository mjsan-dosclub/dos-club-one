"use client";
import { useActionState, useState } from "react";
import { AddParticipant } from "../../add-participant";
import { adjustAction, duplicateAction, matchAction, type AttState } from "./actions";

function Msg({ s }: { s: AttState }) {
  return <>{s.error && <div role="alert" className="one-error">{s.error}</div>}{s.ok && <div role="status" className="one-help">{s.ok}</div>}</>;
}

/** Correct one attendee's status. A reason is required and goes to the audit history. */
export function RowAdjust({ episodeId, registrationId, name, adjusted }: { episodeId: number; registrationId: number; name: string; adjusted: boolean }) {
  const [open, setOpen] = useState(false);
  const [s, run, pending] = useActionState<AttState, FormData>(adjustAction.bind(null, episodeId, registrationId), {});
  if (!open) return <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(true)}>{adjusted ? "Change" : "Adjust"}</button>;
  return (
    <form action={run} noValidate>
      <div className="one-field">
        <label htmlFor={`st-${registrationId}`}>Status for {name}</label>
        <select id={`st-${registrationId}`} name="status" className="one-input" defaultValue="present">
          <option value="present">Present</option><option value="partial">Partial</option><option value="absent">Absent</option>
          {adjusted && <option value="clear">Use Zoom evidence</option>}
        </select>
      </div>
      <div className="one-field">
        <label htmlFor={`rs-${registrationId}`}>Reason (saved in the audit history)</label>
        <input id={`rs-${registrationId}`} name="reason" className="one-input" minLength={3} maxLength={1000} placeholder="e.g. Joined on a second device" />
      </div>
      <Msg s={s} />
      <div className="seat-actions">
        <button className="one-btn" type="submit" disabled={pending}>Save</button>
        <button className="one-btn one-btn-ghost" type="button" onClick={() => setOpen(false)}>Close</button>
      </div>
    </form>
  );
}

type P = { id: string; name: string | null; email: string | null; duration_seconds: number };

export function UnmatchedRow({ episodeId, p, registrations, others }: { episodeId: number; p: P; registrations: { registration_id: number; full_name: string; email: string }[]; others: P[] }) {
  const [m, runMatch, matching] = useActionState<AttState, FormData>(matchAction.bind(null, episodeId, p.id), {});
  const [d, runDup, dupBusy] = useActionState<AttState, FormData>(duplicateAction.bind(null, episodeId, p.id, "exclude"), {});
  return (
    <div className="ev-unmatched">
      <div><b>{p.name || "Unnamed participant"}</b><br /><span className="one-muted">{p.email || "No email returned"} · {Math.round(p.duration_seconds / 60)} minutes</span></div>
      <form action={runMatch} className="seat-inline" noValidate>
        <label htmlFor={`m-${p.id}`} className="one-sub">Link to</label>
        <select id={`m-${p.id}`} name="registration_id" className="one-input"><option value="">Choose a registration…</option>{registrations.map((r) => <option key={r.registration_id} value={r.registration_id}>{r.full_name} · {r.email}</option>)}</select>
        <button className="one-btn" type="submit" disabled={matching}>Link</button>
      </form>
      {others.length > 0 && (
        <form action={runDup} className="seat-inline" noValidate>
          <label htmlFor={`d-${p.id}`} className="one-sub">Duplicate of</label>
          <select id={`d-${p.id}`} name="target_id" className="one-input"><option value="">Choose the original…</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name || "Unnamed"} · {o.email || "no email"}</option>)}</select>
          <input name="reason" className="one-input" placeholder="Reason (3+ characters)" aria-label="Reason" />
          <button className="one-btn one-btn-danger" type="submit" disabled={dupBusy}>Exclude</button>
        </form>
      )}
      <AddParticipant episodeId={episodeId} participant={{ id: p.id, name: p.name, email: p.email }} />
      <Msg s={m} /><Msg s={d} />
    </div>
  );
}

export function DuplicateRow({ episodeId, p }: { episodeId: number; p: P & { review_note: string | null } }) {
  const [s, run, busy] = useActionState<AttState, FormData>(duplicateAction.bind(null, episodeId, p.id, "restore"), {});
  return (
    <form action={run} className="ev-unmatched" noValidate>
      <div><b>{p.name || "Unnamed participant"}</b><br /><span className="one-muted">{p.email || "No email"} · {Math.round(p.duration_seconds / 60)} min · {p.review_note}</span></div>
      <div className="seat-inline"><input name="reason" className="one-input" placeholder="Reason to restore" aria-label="Reason" /><button className="one-btn one-btn-ghost" type="submit" disabled={busy}>Restore for review</button></div>
      <Msg s={s} />
    </form>
  );
}
