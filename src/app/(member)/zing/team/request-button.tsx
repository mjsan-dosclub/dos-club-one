"use client";
import { useState, useTransition } from "react";
import { requestAction } from "../actions";

export function RequestButton({ hackathonId, token }: { hackathonId: string; token: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (<><button type="button" className="one-btn" disabled={pending} onClick={() => start(async () => { const r = await requestAction(hackathonId, token); if (r?.error) setErr(r.error); })}>{pending ? "Sending…" : "Request to join my team"}</button>{err && <div role="alert" className="one-error">{err}</div>}</>);
}
