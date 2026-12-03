"use client";
import { useActionState } from "react";
import { saveChoicesAction, type ChoicesState } from "./actions";

const bare = (u: string | null) => (u ? u.replace(/^https?:\/\/(www\.)?/, "") : "Not added yet");

/** Contact details on the PDF (board 86). LinkedIn and GitHub are required and always shown; the rest are off until switched on. */
export function ChoicesForm({ linkedin, github, email, mobile }: { linkedin: string | null; github: string | null; email: { value: string; shown: boolean }; mobile: { value: string | null; shown: boolean } }) {
  const [state, action, pending] = useActionState<ChoicesState, FormData>(saveChoicesAction, {});
  return (
    <form action={action}>
      <div className="pp-rows">
        <div className="pp-row"><div><b>LinkedIn</b><span className="pp-val">{bare(linkedin)}</span></div><span className="pp-pill one-badge-ok">Required</span></div>
        <div className="pp-row"><div><b>GitHub</b><span className="pp-val">{bare(github)}</span></div><span className="pp-pill one-badge-ok">Required</span></div>
        <label className="pp-row"><div><b>Email</b><span className="pp-val">{email.value}</span></div><input type="checkbox" role="switch" className="one-switch" name="showEmail" defaultChecked={email.shown} aria-label="Show my email on the passport" /></label>
        <label className="pp-row"><div><b>Mobile</b><span className="pp-val">{mobile.value ?? "Not added yet"}</span></div><input type="checkbox" role="switch" className="one-switch" name="showMobile" defaultChecked={mobile.shown} disabled={!mobile.value} aria-label="Show my mobile on the passport" /></label>
        <label className="pp-row"><div><b>Other social links</b><span className="pp-val">None added</span></div><input type="checkbox" role="switch" className="one-switch" disabled aria-label="Show my other social links on the passport" /></label>
      </div>
      <div className="pp-note" style={{ marginTop: 10 }}>LinkedIn and GitHub are required and always shown. You choose whether the rest appear. They are off until you switch them on.</div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="one-help">Saved.</div>}
      <div className="pp-more"><button type="submit" className="one-btn one-btn-ghost" disabled={pending}>{pending ? "Saving…" : "Save choices"}</button></div>
    </form>
  );
}
