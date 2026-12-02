"use client";
import { useState, useTransition } from "react";
import { formatDay } from "@/lib/format-time";
import { purgeAction, restoreAction, type SimpleState } from "../actions";
import { ConfirmForm } from "../confirm-form";

export function TrashRow({ row }: { row: { id: string; episode_number: number; title: string; deleted_at: string } }) {
  const [state, setState] = useState<SimpleState>({});
  const [purging, setPurging] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="one-card" style={{ marginBottom: 12 }}>
      <b>Episode {row.episode_number} · {row.title}</b>
      <div className="one-sub">Deleted {formatDay(new Date(row.deleted_at))}</div>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="one-help">{state.ok}</div>}
      <div className="seat-actions" style={{ marginTop: 10 }}>
        <button className="one-btn" type="button" disabled={pending} onClick={() => start(async () => setState(await restoreAction(row.id)))}>Restore</button>
        <button className="one-btn one-btn-danger" type="button" onClick={() => setPurging(!purging)}>Delete permanently</button>
      </div>
      {purging && <div style={{ marginTop: 12 }}><ConfirmForm action={purgeAction.bind(null, row.id)} phrase="DELETE PERMANENTLY" label="Delete permanently" danger /></div>}
    </div>
  );
}
