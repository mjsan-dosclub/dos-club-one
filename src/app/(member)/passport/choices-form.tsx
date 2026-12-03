"use client";
import { useActionState } from "react";
import { saveChoicesAction, type ChoicesState } from "./actions";

/** Contact details on the PDF. LinkedIn and GitHub are required and always shown; the rest are off until switched on. */
export function ChoicesForm({ linkedin, github, email, mobile }: { linkedin: string | null; github: string | null; email: { value: string; shown: boolean }; mobile: { value: string | null; shown: boolean } }) {
  const [state, action, pending] = useActionState<ChoicesState, FormData>(saveChoicesAction, {});
  return (
    <form action={action} className="pp-contact">
      <div className="pp-row"><div><div className="one-eyebrow">LinkedIn</div><div className="one-mono">{linkedin ?? "Not added yet"}</div></div><span className="one-badge one-badge-ok">Required</span></div>
      <div className="pp-row"><div><div className="one-eyebrow">GitHub</div><div className="one-mono">{github ?? "Not added yet"}</div></div><span className="one-badge one-badge-ok">Required</span></div>
      <label className="pp-row"><div><div className="one-eyebrow">Email</div><div className="one-mono">{email.value}</div></div><input type="checkbox" name="showEmail" defaultChecked={email.shown} aria-label="Show my email on the passport" /></label>
      <label className="pp-row"><div><div className="one-eyebrow">Mobile</div><div className="one-mono">{mobile.value ?? "Not added yet"}</div></div><input type="checkbox" name="showMobile" defaultChecked={mobile.shown} disabled={!mobile.value} aria-label="Show my mobile on the passport" /></label>
      <div className="pp-row"><div><div className="one-eyebrow">Other social links</div><div className="one-help">None added</div></div></div>
      <p className="one-help">LinkedIn and GitHub are required and always shown. You choose whether the rest appear. They are off until you switch them on.</p>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="one-help">Saved.</div>}
      <div className="one-actions"><button type="submit" className="one-btn one-btn-ghost" disabled={pending}>{pending ? "Saving…" : "Save choices"}</button></div>
    </form>
  );
}
