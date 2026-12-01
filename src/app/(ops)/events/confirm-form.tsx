"use client";
import { useActionState } from "react";
import type { SimpleState } from "./actions";

/** Typed confirmation instead of a browser pop-up. The button stays off until the exact words are typed. */
export function ConfirmForm({ action, phrase, label, danger }: { action: (p: SimpleState, fd: FormData) => Promise<SimpleState>; phrase: string; label: string; danger?: boolean }) {
  const [state, run, pending] = useActionState<SimpleState, FormData>(action, {});
  return (
    <form action={run} noValidate>
      <div className="one-field">
        <label htmlFor="confirmation">Type <span className="one-mono">{phrase}</span> to confirm</label>
        <input id="confirmation" name="confirmation" className="one-input" autoComplete="off" required aria-invalid={!!state.error} />
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
        {state.ok && <div role="status" className="one-help">{state.ok}</div>}
      </div>
      <div className="one-actions">
        <button className="one-btn" type="submit" disabled={pending} data-danger={danger ? "true" : undefined}>{pending ? "Working…" : label}</button>
      </div>
    </form>
  );
}
