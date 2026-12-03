"use client";
import { useActionState, useState } from "react";
import { decideAction, type DecisionState } from "./actions";

export function DecisionForm({ id }: { id: string }) {
  const [s, run, pending] = useActionState<DecisionState, FormData>(decideAction, {});
  const [note, setNote] = useState("");
  return (
    <form action={run} className="rep-note">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="rep-note" style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Note for the record <span style={{ color: "var(--one-red)" }} aria-hidden="true">*</span></label>
      <textarea id="rep-note" name="note" className="one-input" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} aria-required="true" aria-invalid={!!s.error} aria-describedby="rep-note-help" placeholder="Write what you checked and why you decided this" />
      <p id="rep-note-help" className={s.error ? "one-error" : "one-help"} role={s.error ? "alert" : undefined}>{s.error ?? "Required for every action. Saved in the Audit log."}</p>
      <div className="one-actions">
        <button className="one-btn" name="decision" value="REMOVE" disabled={pending}>Remove from matching</button>
        <button className="one-btn one-btn-ghost" name="decision" value="WARN" disabled={pending}>Warn member</button>
        <button className="one-btn one-btn-ghost" name="decision" value="DISMISS" disabled={pending}>Dismiss report</button>
      </div>
      <p className="one-help" style={{ marginTop: 12, fontSize: 12.5, lineHeight: 1.5 }}>The reporter stays blocked from this member whatever you decide. The reported member is never told who reported.</p>
    </form>
  );
}
