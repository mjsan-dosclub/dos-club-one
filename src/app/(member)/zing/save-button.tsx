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
        onClick={() => start(async () => { const r = await toggleSaveAction(id, !on); if (r.error) setErr(r.error); else setOn(!on); })}>{on ? "★" : "☆"}</button>
      {err && <span role="alert" className="one-error">{err}</span>}
    </span>
  );
}
