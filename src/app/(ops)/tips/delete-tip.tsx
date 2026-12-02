"use client";
import { useActionState } from "react";
import { deleteTipAction, type TipState } from "./actions";

/** Typed confirmation instead of a browser pop-up; deleting a tip removes it for good. */
export function DeleteTip({ id }: { id: number }) {
  const [state, run, pending] = useActionState<TipState, FormData>(deleteTipAction.bind(null, id), {});
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760, marginTop: 16 }}>
      <h2 style={{ marginTop: 0 }}>Delete this tip</h2>
      <p className="one-help">This removes the tip permanently. It cannot be restored.</p>
      <div className="one-field">
        <label htmlFor="del-confirm">Type <span className="one-mono">DELETE</span> to confirm</label>
        <input id="del-confirm" name="confirmation" className="one-input" autoComplete="off" required aria-invalid={!!state.error} />
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
      </div>
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending} data-danger="true">{pending ? "Deleting…" : "Delete tip"}</button></div>
    </form>
  );
}
