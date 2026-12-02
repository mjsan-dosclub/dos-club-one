"use client";
import { useActionState, useState } from "react";
import { deleteAllAction, deleteSelectedAction, sendPushAction, type PushState } from "./actions";

export function SendForm() {
  const [state, run, pending] = useActionState<PushState, FormData>(sendPushAction, {});
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760 }} aria-labelledby="send-h">
      <h2 id="send-h" style={{ marginTop: 0 }}>Send push notification</h2>
      <div className="one-field"><label htmlFor="push-title">Title <span aria-hidden="true">*</span></label><input id="push-title" name="title" className="one-input" maxLength={255} required autoComplete="off" /></div>
      <div className="one-field">
        <label htmlFor="push-url">Target URL</label>
        <input id="push-url" name="url" className="one-input" maxLength={500} placeholder="/ or /register/episode-12" autoComplete="off" />
        <div className="one-help">Optional. Where the notification opens on the website. Leave empty for the home page.</div>
      </div>
      <div className="one-field"><label htmlFor="push-body">Message <span aria-hidden="true">*</span></label><textarea id="push-body" name="body" className="one-input" rows={3} maxLength={1000} required style={{ padding: 14 }} /></div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{state.ok}</span></div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Sending…" : "Send to all subscribers"}</button></div>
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
