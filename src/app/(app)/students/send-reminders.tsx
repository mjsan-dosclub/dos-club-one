"use client";
import { useState, useTransition } from "react";
import { sendRemindersAction } from "./reminder-actions";

export function SendReminders({ eligible }: { eligible: number }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  if (eligible === 0) return null;
  return (
    <div className="mws-remind">
      <button type="button" className="one-btn" disabled={pending} onClick={() => start(async () => {
        try {
          const r = await sendRemindersAction();
          setErr(false);
          setMsg(`${r.sent} reminder${r.sent === 1 ? "" : "s"} sent${r.recentlySent ? `, ${r.recentlySent} already reminded today` : ""}${r.notSent ? `, ${r.notSent} not sent` : ""}.`);
        } catch { setErr(true); setMsg("We could not send the reminders. Try again."); }
      })}>{pending ? "Sending…" : "Send reminder"}</button>
      {msg && <div role={err ? "alert" : "status"} className={err ? "one-error" : "one-sub"}>{msg}</div>}
    </div>
  );
}
