"use client";
import { useState, useTransition } from "react";
import { deleteTestAction } from "./actions";

export function DeleteTestButton({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!asking) return <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsking(true)}>Delete</button>;
  return (
    <span className="seat-inline" role="group" aria-label="Confirm deleting this test record">
      <button className="one-btn" type="button" disabled={pending} onClick={() => start(async () => { const r = await deleteTestAction(id); if (r.error) setError(r.error); })}>{pending ? "Deleting…" : "Yes, delete"}</button>
      <button className="one-btn one-btn-ghost" type="button" disabled={pending} onClick={() => { setAsking(false); setError(null); }}>Keep</button>
      {error && <span role="alert" className="one-error">{error}</span>}
    </span>
  );
}
