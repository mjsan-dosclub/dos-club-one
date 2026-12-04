"use client";
import { useActionState } from "react";
import { sendTestAction, type TestState } from "./actions";

export function TestForm({ subject, body }: { subject: string; body: string }) {
  const [state, action, busy] = useActionState<TestState, FormData>(sendTestAction, {});
  return (
    <form action={action} className="one-card sup-test">
      <div className="one-eyebrow">Email delivery test</div>
      <div className="one-sub" style={{ marginTop: 6 }}>Send this message to one address to check that our email arrives. The result shows below once Amazon SES reports it.</div>
      <div className="one-field" style={{ marginTop: 14 }}>
        <label htmlFor="sup-to">Receiver email<span className="one-req" aria-hidden="true"> *</span></label>
        <input id="sup-to" name="to" type="email" className="one-input" required placeholder="name@example.com" autoComplete="off" aria-describedby="sup-to-help" aria-invalid={state.error ? true : undefined} />
        <div id="sup-to-help" className="one-help">Use an address you can open. Do not test with made-up addresses: a bounce hurts our sending reputation.</div>
      </div>
      <div className="one-field" style={{ marginTop: 12 }}>
        <label htmlFor="sup-msg">Message</label>
        <div id="sup-msg" className="sup-msg"><b>{subject}</b><div>{body}</div></div>
      </div>
      {state.error && <div role="alert" className="one-error" style={{ marginTop: 10 }}>{state.error}</div>}
      {state.ok && <div role="status" className="one-help" style={{ marginTop: 10 }}>Sent to Amazon SES. The status below changes to Delivered when it reaches the receiver.</div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send test email"}</button></div>
    </form>
  );
}
