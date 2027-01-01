"use client";
import { useActionState } from "react";
import type { CertState } from "./actions";

type Action = (p: CertState, fd: FormData) => Promise<CertState>;

/** A small form with a typed reason instead of a browser pop-up. */
export function ReasonForm({ action, label, fields, danger }: { action: Action; label: string; fields: { name: string; label: string; placeholder?: string; defaultValue?: string }[]; danger?: boolean }) {
  const [state, run, pending] = useActionState<CertState, FormData>(action, {});
  return (
    <form action={run} noValidate className="ic-reason">
      {fields.map((f) => (
        <div className="one-field" key={f.name}>
          <label htmlFor={`${label}-${f.name}`}>{f.label} <span aria-hidden="true">*</span></label>
          <input id={`${label}-${f.name}`} name={f.name} className="one-input" required placeholder={f.placeholder} defaultValue={f.defaultValue} autoComplete="off" />
        </div>
      ))}
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="one-help">{state.ok}</div>}
      <button className="one-btn" type="submit" disabled={pending} data-danger={danger ? "true" : undefined}>{pending ? "Working…" : label}</button>
    </form>
  );
}

export function IssueForm({ action, ready, disabled, noun = "certificate" }: { action: Action; ready: number; disabled?: boolean; noun?: string }) {
  const [state, run, pending] = useActionState<CertState, FormData>(action, {});
  return (
    <form action={run}>
      <button className="one-btn" type="submit" disabled={pending || disabled || ready === 0}>{pending ? "Issuing…" : `Issue ${ready} ${noun}${ready === 1 ? "" : "s"}`}</button>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="one-help">{state.ok}</div>}
    </form>
  );
}
