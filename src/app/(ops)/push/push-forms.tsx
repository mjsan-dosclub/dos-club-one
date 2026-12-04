"use client";
import { useActionState, useState } from "react";
import { deleteAllAction, deleteSelectedAction, sendPushAction, type PushState } from "./actions";

export function SendForm() {
  const [state, run, pending] = useActionState<PushState, FormData>(sendPushAction, {});
  const [len, setLen] = useState(0);
  return (
    <form action={run} noValidate className="ps-form" aria-labelledby="send-h">
      <div className="ps-field">
        <label className="ps-label" htmlFor="push-title">Notification title<span className="ps-req"> *</span></label>
        <input id="push-title" name="title" className="ps-input" maxLength={255} required autoComplete="off" placeholder="e.g. EP 21 starts in 30 minutes" />
      </div>
      <div className="ps-field">
        <label className="ps-label" htmlFor="push-body">Message body<span className="ps-req"> *</span></label>
        <textarea id="push-body" name="body" className="ps-input" rows={1} maxLength={120} required placeholder="Notification message body..." onChange={(e) => setLen(e.target.value.length)} />
        <div className="ps-count">{len} of 120</div>
      </div>
      <div className="ps-field">
        <label className="ps-label" htmlFor="push-url">Target URL<span className="ps-opt"> optional</span></label>
        <input id="push-url" name="url" className="ps-input" maxLength={500} placeholder="e.g. / or https://example.com" autoComplete="off" />
      </div>
      <div className="ps-warn">
        <div className="ps-warn-mark" aria-hidden="true">!</div>
        <div>
          <div className="ps-warn-title">Check before sending</div>
          <div className="ps-warn-text">Push cannot be recalled. Silent episodes stay silent unless you send this by hand.</div>
        </div>
      </div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{state.ok}</span></div>}
      <button className="one-btn ps-btn" type="submit" disabled={pending}>{pending ? "Sending…" : "Send notification"}</button>
    </form>
  );
}

/** Deletes the rows ticked in the table (the checkboxes point at this form by id). Asks again inline instead of a browser pop-up. */
export function DeleteSelected({ formId }: { formId: string }) {
  const [asking, setAsking] = useState(false);
  const [state, run, pending] = useActionState<PushState, FormData>(async (p, fd) => { const r = await deleteSelectedAction(p, fd); setAsking(false); return r; }, {});
  return (
    <form id={formId} action={run} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "12px 0" }}>
      {!asking ? <button type="button" className="one-btn one-btn-ghost" onClick={() => setAsking(true)}>Delete selected</button> : (
        <>
          <span>Permanently delete the ticked entries from the history?</span>
          <button className="one-btn" type="submit" disabled={pending} data-danger="true">{pending ? "Deleting…" : "Yes, delete selected"}</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setAsking(false)}>Cancel</button>
        </>
      )}
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </form>
  );
}

export function DeleteAll() {
  const [state, run, pending] = useActionState<PushState, FormData>(deleteAllAction, {});
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760, marginTop: 16 }}>
      <p className="one-help" style={{ marginTop: 0 }}>This permanently deletes every entry in the notification history. It cannot be undone.</p>
      <div className="one-field">
        <label htmlFor="all-confirm">Type <span className="one-mono">DELETE ALL</span> to confirm</label>
        <input id="all-confirm" name="confirmation" className="one-input" autoComplete="off" required aria-invalid={!!state.error} />
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
        {state.ok && <div role="status" className="one-help">{state.ok}</div>}
      </div>
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending} data-danger="true">{pending ? "Deleting…" : "Delete all history"}</button></div>
    </form>
  );
}
