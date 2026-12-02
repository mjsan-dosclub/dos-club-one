"use client";
import { useState, useTransition } from "react";
import { toggleRegistrationAction } from "./actions";

/** The "Registration enabled" switch on a dashboard card. It says what happened. */
export function RegistrationToggle({ id, open }: { id: number; open: boolean }) {
  const [on, setOn] = useState(open);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();
  return (
    <div className="dash-reg">
      <label className="ef-check">
        <input type="checkbox" checked={on} disabled={pending} onChange={(e) => {
          const next = e.target.checked;
          start(async () => { const r = await toggleRegistrationAction(id, next); if (r.error) setMsg({ error: r.error }); else { setOn(next); setMsg({ ok: next ? "Registration opened." : "Registration closed." }); } });
        }} /> Registration enabled
      </label>
      {msg.error && <div role="alert" className="one-error">{msg.error}</div>}
      {msg.ok && <div role="status" className="one-help">{msg.ok}</div>}
    </div>
  );
}
