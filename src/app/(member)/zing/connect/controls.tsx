"use client";
import { useActionState, useState, useTransition } from "react";
import { REPORT_REASONS } from "@/lib/validation/zing";
import { cancelAction, decideAction, removeAction, reportAction, type FormState } from "../actions";

export function ConnectControls({ id, kind }: { id: string; kind: "decide" | "cancel" | "remove" | "none" }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const go = (fn: () => Promise<FormState>) => start(async () => setErr((await fn()).error ?? ""));
  if (kind === "none") return null;
  return (
    <span className="zing-actions">
      {kind === "decide" && (<><button className="one-btn" disabled={pending} onClick={() => go(() => decideAction(id, "accept"))}>Accept</button><button className="one-btn one-btn-ghost" disabled={pending} onClick={() => go(() => decideAction(id, "decline"))}>Not now</button><button className="one-btn one-btn-ghost" disabled={pending} onClick={() => go(() => decideAction(id, "block"))}>Block</button></>)}
      {kind === "cancel" && <button className="one-btn one-btn-ghost" disabled={pending} onClick={() => go(() => cancelAction(id))}>Cancel</button>}
      {kind === "remove" && <button className="one-btn one-btn-ghost" disabled={pending} onClick={() => go(() => removeAction(id))}>Remove connection</button>}
      {err && <span role="alert" className="one-error">{err}</span>}
    </span>
  );
}

export function ReportForm({ requestId }: { requestId: string }) {
  const [open, setOpen] = useState(false);
  const [s, run, pending] = useActionState<FormState, FormData>(reportAction, {});
  if (s.saved) return <p role="status" className="one-help">Reported and blocked. Reports are private; the other person is not told who reported.</p>;
  if (!open) return <p><button type="button" className="one-link zing-linkbtn" onClick={() => setOpen(true)}>Report this request</button></p>;
  return (
    <form action={run} className="zing-report"><input type="hidden" name="requestId" value={requestId} /><b>What went wrong?</b>
      {Object.entries(REPORT_REASONS).map(([k, l]) => <label key={k} className="zing-pick"><input type="radio" name="reason" value={k} required /> {l}</label>)}
      {s.error && <div role="alert" className="one-error">{s.error}</div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>Report and block</button><button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(false)}>Cancel</button></div>
      <p className="one-help">Reports are private. The other person is not told who reported.</p></form>
  );
}
