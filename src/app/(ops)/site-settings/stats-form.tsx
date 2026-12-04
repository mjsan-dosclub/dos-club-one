"use client";
import { useActionState, useState } from "react";
import { saveStatsAction, type SettingsState } from "./actions";

type Stat = { value: string; label: string };

// Board 37: Value and Label per row, Remove, then Add number and Save settings (DC-187).
export function StatsForm({ initial }: { initial: Stat[] }) {
  const [rows, setRows] = useState<Stat[]>(initial);
  const [state, run, pending] = useActionState<SettingsState, FormData>(saveStatsAction, {});
  const change = (i: number, key: keyof Stat, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  return (
    <form action={run} noValidate className="ss-card">
      <div className="ss-title">Club numbers</div>
      <div className="ss-sub">Computed automatically values are shown but cannot be edited.</div>
      {rows.map((r, i) => (
        <div className="ss-row" key={i}>
          <div className="ss-field"><label className="ss-label" htmlFor={`v${i}`}>Value<span className="ss-opt"> optional</span></label><input id={`v${i}`} name="value" className="ss-input" value={r.value} maxLength={20} onChange={(e) => change(i, "value", e.target.value)} /></div>
          <div className="ss-field"><label className="ss-label" htmlFor={`l${i}`}>Label<span className="ss-opt"> optional</span></label><input id={`l${i}`} name="label" className="ss-input" value={r.label} maxLength={40} onChange={(e) => change(i, "label", e.target.value)} /></div>
          <button type="button" className="one-btn one-btn-link ss-btn" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      {rows.length === 0 && <div className="ss-empty">No club numbers yet. Nothing is shown on the website until you add some.</div>}
      {state.error && <div role="alert" className="one-error ss-msg">{state.error}</div>}
      {state.ok && <div role="status" className="flash ss-msg"><span className="flash-icon" aria-hidden="true">✓</span><span>{state.ok}</span></div>}
      <div className="ss-btns">
        <button type="button" className="one-btn one-btn-ghost ss-btn" disabled={rows.length >= 8} onClick={() => setRows([...rows, { value: "", label: "" }])}>Add number</button>
        <button type="submit" className="one-btn ss-btn" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
      </div>
    </form>
  );
}
