"use client";
import { useActionState, useState } from "react";
import { addDomainAction, updateDomainAction, type SettingsState } from "../actions";

// Board 37 (Domains): the Name field above the table; the New domain button in the heading submits it (form id add-domain).
export function AddDomainForm() {
  const [state, run] = useActionState<SettingsState, FormData>(addDomainAction, {});
  return (
    <form id="add-domain" action={run} noValidate className="ss-field">
      <label className="ss-label" htmlFor="new-domain">Name<span className="ss-req"> *</span></label>
      <input id="new-domain" name="label" className="ss-input" maxLength={40} required placeholder="e.g. Data & Analytics" autoComplete="off" />
      {state.error && <div role="alert" className="one-error ss-msg">{state.error}</div>}
      {state.ok && <div role="status" className="flash ss-msg"><span className="flash-icon" aria-hidden="true">✓</span><span>{state.ok}</span></div>}
    </form>
  );
}

/** One row: the name and Edit; Edit opens the rename, the Shown tick and Save (extras the board does not draw, DC-187). */
export function DomainRow({ domainKey, label, active, speakers, episodes }: { domainKey: string; label: string; active: boolean; speakers: number; episodes: number }) {
  const [editing, setEditing] = useState(false);
  const [state, run, pending] = useActionState<SettingsState, FormData>(updateDomainAction.bind(null, domainKey), {});
  if (!editing) {
    return (
      <div className="ss-row-d" role="row">
        <div role="cell">{label}{!active && <span className="ss-hidden"> Hidden</span>}</div>
        <div role="cell"><button type="button" className="one-btn one-btn-ghost ss-btn" onClick={() => setEditing(true)}>Edit</button></div>
      </div>
    );
  }
  return (
    <form action={run} noValidate className="ss-edit" role="row">
      <input name="label" className="ss-input" aria-label={`Name for ${label}`} defaultValue={label} maxLength={40} required />
      <label className="ss-check"><input type="checkbox" name="is_active" defaultChecked={active} /> Shown</label>
      <span className="ss-used">Used by {speakers} speaker{speakers === 1 ? "" : "s"} · {episodes} episode{episodes === 1 ? "" : "s"}</span>
      <div className="ss-btns">
        <button className="one-btn ss-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <button type="button" className="one-btn one-btn-ghost ss-btn" onClick={() => setEditing(false)}>Cancel</button>
      </div>
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </form>
  );
}
