"use client";
import { useState, useTransition } from "react";
import { removeSuppressionAction } from "./actions";

export function RemoveButton({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!asking) return <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsking(true)}>Remove</button>;
  return (
    <span className="seat-inline" role="group" aria-label="Confirm removing this address">
      <span className="one-help">Email will go to this address again.</span>
      <button className="one-btn" type="button" disabled={pending} onClick={() => start(async () => { const r = await removeSuppressionAction(id); if (r.error) setError(r.error); })}>{pending ? "Removing…" : "Yes, remove"}</button>
      <button className="one-btn one-btn-ghost" type="button" disabled={pending} onClick={() => { setAsking(false); setError(null); }}>Keep blocked</button>
      {error && <span role="alert" className="one-error">{error}</span>}
    </span>
  );
}
