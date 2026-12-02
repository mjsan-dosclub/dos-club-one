"use client";
import { useActionState } from "react";
import { addDomainAction, updateDomainAction, type SettingsState } from "../actions";

export function AddDomainForm() {
  const [state, run, pending] = useActionState<SettingsState, FormData>(addDomainAction, {});
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760 }}>
      <div className="one-field">
        <label htmlFor="new-domain">New domain <span aria-hidden="true">*</span></label>
        <input id="new-domain" name="label" className="one-input" maxLength={40} required placeholder="e.g. Data & Analytics" autoComplete="off" />
      </div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="one-help">{state.ok}</div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Adding…" : "Add domain"}</button></div>
    </form>
  );
}

export function DomainRowForm({ domainKey, label, active }: { domainKey: string; label: string; active: boolean }) {
  const [state, run, pending] = useActionState<SettingsState, FormData>(updateDomainAction.bind(null, domainKey), {});
  return (
    <form action={run} noValidate style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
      <input name="label" className="one-input" aria-label={`Name for ${label}`} defaultValue={label} maxLength={40} required style={{ maxWidth: 280 }} />
      <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><input type="checkbox" name="is_active" defaultChecked={active} /> Shown</label>
      <button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </form>
  );
}
