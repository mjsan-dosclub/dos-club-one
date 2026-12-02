"use client";
import { useActionState } from "react";
import { confirmNameAction, type NameState } from "./actions";

export function NameForm({ suggested }: { suggested: string }) {
  const [state, run, pending] = useActionState<NameState, FormData>(confirmNameAction, {});
  return (
    <form action={run} noValidate className="one-card">
      <h3>Confirm the name for your certificates</h3>
      <p>This is printed on every certificate, in capitals. Check the spelling: after you confirm it, only a Super Admin can change it.</p>
      <div className="one-field m-gap">
        <label htmlFor="cert-name">Name on certificates <span aria-hidden="true">*</span></label>
        <input id="cert-name" name="name" className="one-input" required defaultValue={state.value ?? suggested} autoComplete="name" aria-invalid={!!state.error} />
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
      </div>
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Confirm name"}</button></div>
    </form>
  );
}
