"use client";
import { useState, useTransition } from "react";
import { restoreAction } from "./actions";

export function RestoreButton({ id }: { id: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="seat-inline">
      <button className="one-btn" type="button" disabled={pending} onClick={() => start(async () => setError((await restoreAction(id)).error ?? null))}>{pending ? "Restoring…" : "Restore"}</button>
      {error && <span role="alert" className="one-error">{error}</span>}
    </span>
  );
}
