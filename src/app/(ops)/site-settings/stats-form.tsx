"use client";
import { useActionState, useState } from "react";
import { saveStatsAction, type SettingsState } from "./actions";

type Stat = { value: string; label: string };

export function StatsForm({ initial }: { initial: Stat[] }) {
  const [rows, setRows] = useState<Stat[]>(initial);
  const [state, run, pending] = useActionState<SettingsState, FormData>(saveStatsAction, {});
  const change = (i: number, key: keyof Stat, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  return (
    <form action={run} noValidate className="one-card" style={{ maxWidth: 760 }}>
      <h3>Club numbers</h3>
      {rows.map((r, i) => (
        <div className="fl" key={i} style={{ display: "grid", gridTemplateColumns: "8rem 1fr auto", gap: 12, alignItems: "end", marginTop: 12 }}>
          <div className="one-field"><label htmlFor={`v${i}`}>Value <span aria-hidden="true">*</span></label><input id={`v${i}`} name="value" className="one-input" value={r.value} maxLength={20} required placeholder="6000+" onChange={(e) => change(i, "value", e.target.value)} /></div>
          <div className="one-field"><label htmlFor={`l${i}`}>Label <span aria-hidden="true">*</span></label><input id={`l${i}`} name="label" className="one-input" value={r.label} maxLength={40} required placeholder="in the DOS community" onChange={(e) => change(i, "label", e.target.value)} /></div>
          <button type="button" className="one-btn one-btn-ghost" data-danger="true" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      {rows.length === 0 && <p className="m-gap">No club numbers yet. Nothing is shown on the website until you add some.</p>}
      {state.error && <div role="alert" className="one-error m-gap">{state.error}</div>}
      {state.ok && <div role="status" className="one-help m-gap">{state.ok}</div>}
      <div className="one-actions">
        <button type="button" className="one-btn one-btn-ghost" disabled={rows.length >= 8} onClick={() => setRows([...rows, { value: "", label: "" }])}>Add number</button>
        <button type="submit" className="one-btn" disabled={pending}>{pending ? "Saving…" : "Save club numbers"}</button>
      </div>
    </form>
  );
}
