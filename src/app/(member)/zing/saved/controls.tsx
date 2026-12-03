"use client";
import { useState, useTransition } from "react";
import { alertAction, followAction } from "../actions";

export function FollowChip({ id, name, on }: { id: string; name: string; on: boolean }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <span><button type="button" className={`one-badge zing-follow${v ? " zing-follow-on" : ""}`} aria-pressed={v} disabled={pending} onClick={() => start(async () => { const r = await followAction(id, !v); if (r.error) setErr(r.error); else setV(!v); })}>{v ? "✓ " : ""}{name}</button>{err && <span role="alert" className="one-error"> {err}</span>}</span>
  );
}

export function AlertSwitch({ k, title, hint, on }: { k: string; title: string; hint: string; on: boolean }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <div className="zing-row"><div><b>{title}</b><div className="one-help">{hint}</div>{err && <div role="alert" className="one-error">{err}</div>}</div>
      <label><input type="checkbox" role="switch" checked={v} disabled={pending} onChange={() => start(async () => { const r = await alertAction(k, !v); if (r.error) setErr(r.error); else setV(!v); })} /> {v ? "On" : "Off"}</label></div>
  );
}
