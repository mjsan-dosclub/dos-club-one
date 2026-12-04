"use client";
import { useState, useTransition } from "react";
import { toggleSaveAction } from "./actions";

export function SaveButton({ id, saved }: { id: string; saved: boolean }) {
  const [on, setOn] = useState(saved);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <span>
      <button type="button" className="zing-save" aria-pressed={on} aria-label={on ? "Remove bookmark" : "Save this hackathon"} disabled={pending}
        onClick={() => start(async () => { const r = await toggleSaveAction(id, !on); if (r.error) setErr(r.error); else setOn(!on); })}><svg width="16" height="16" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg></button>
      {err && <span role="alert" className="one-error">{err}</span>}
    </span>
  );
}
