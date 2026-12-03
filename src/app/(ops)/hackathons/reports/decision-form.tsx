"use client";
import { useActionState } from "react";
import { decideAction, type DecisionState } from "./actions";

export function DecisionForm({ id }: { id: string }) {
  const [s, run, pending] = useActionState<DecisionState, FormData>(decideAction, {});
  return (
    <form action={run} aria-labelledby="dec-h"><h3 id="dec-h">Note for the record <span aria-hidden="true">*</span></h3><input type="hidden" name="id" value={id} />
      <textarea name="note" className="one-input" rows={3} maxLength={1000} required aria-label="Note for the record" placeholder="Write what you checked and why you decided this" />
      <p className="one-help">Required for every action. Saved in the Audit log.</p>
      {s.error && <div role="alert" className="one-error">{s.error}</div>}{s.done && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{s.done}</span></div>}
      <div className="one-actions"><button className="one-btn" name="decision" value="REMOVE" disabled={pending}>Remove from matching</button><button className="one-btn one-btn-ghost" name="decision" value="WARN" disabled={pending}>Warn member</button><button className="one-btn one-btn-ghost" name="decision" value="DISMISS" disabled={pending}>Dismiss report</button></div>
      <p className="one-help">The reporter stays blocked from this member whatever you decide. The reported member is never told who reported.</p></form>
  );
}
