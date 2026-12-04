"use client";
import { useState, useTransition } from "react";
import { alertAction, followAction } from "../actions";

export function FollowChip({ id, name, on }: { id: string; name: string; on: boolean }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <span><button type="button" className={`zing-follow-chip${v ? " zing-follow-chip-on" : ""}`} aria-pressed={v} disabled={pending} onClick={() => start(async () => { const r = await followAction(id, !v); if (r.error) setErr(r.error); else setV(!v); })}>{v ? "✓ " : ""}{name}</button>{err && <span role="alert" className="one-error">{err}</span>}</span>
  );
}

export function AlertSwitch({ k, title, hint, on }: { k: string; title: string; hint: string; on: boolean }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <div className="zing-alert"><div><div className="zing-alert-t">{title}</div><div className="zing-alert-d">{hint}</div>{err && <div role="alert" className="one-error">{err}</div>}</div>
      <button type="button" role="switch" aria-checked={v} aria-label={title} className={`one-badge ${v ? "one-badge-ok" : "one-badge-muted"}`} disabled={pending} onClick={() => start(async () => { const r = await alertAction(k, !v); if (r.error) setErr(r.error); else setV(!v); })}>{v ? "On" : "Off"}</button></div>
  );
}
