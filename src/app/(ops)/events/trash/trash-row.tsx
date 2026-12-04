"use client";
import { useActionState, useState, useTransition } from "react";
import { formatDay } from "@/lib/format-time";
import { purgeAction, restoreAction, type SimpleState } from "../actions";

type Row = { id: string; episode_number: number; title: string; deleted_at: string };

// Board 38: Ep, Event, Deleted and Restore / Delete permanently per row; the typed confirmation card sits under the info banner (DC-188).
export function TrashList({ rows }: { rows: Row[] }) {
  const [state, setState] = useState<SimpleState>({});
  const [purgeId, setPurgeId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      {state.error && <div role="alert" className="one-error et-msg">{state.error}</div>}
      {state.ok && <div role="status" className="flash et-msg"><span className="flash-icon" aria-hidden="true">✓</span><span>{state.ok}</span></div>}
      <div className="et-table" role="table" aria-label="Event trash">
        <div className="et-th" role="row"><div role="columnheader">Ep</div><div role="columnheader">Event</div><div role="columnheader">Deleted</div><div role="columnheader" /></div>
        {rows.length === 0 && <div className="et-empty">Trash is empty.</div>}
        {rows.map((r) => (
          <div key={r.id} className="et-row" role="row">
            <div role="cell">#{r.episode_number}</div>
            <div role="cell">{r.title}</div>
            <div role="cell">{formatDay(new Date(r.deleted_at))}</div>
            <div role="cell" className="et-actions">
              <button className="one-btn one-btn-ghost et-btn" type="button" disabled={pending} onClick={() => start(async () => { setPurgeId(null); setState(await restoreAction(r.id)); })}>Restore</button>
              <button className="one-btn one-btn-link et-btn" type="button" onClick={() => setPurgeId(r.id)}>Delete permanently</button>
            </div>
          </div>
        ))}
      </div>
      <div className="et-banner">
        <div className="et-banner-mark" aria-hidden="true">i</div>
        <div>
          <div className="et-banner-title">Restoring leaves the event inactive</div>
          <div className="et-banner-text">Registration stays closed and campaigns stay paused. Restore before reusing the episode number.</div>
        </div>
      </div>
      {purgeId && <PurgeCard key={purgeId} id={purgeId} onCancel={() => setPurgeId(null)} />}
    </>
  );
}

function PurgeCard({ id, onCancel }: { id: string; onCancel: () => void }) {
  const [state, run, pending] = useActionState<SimpleState, FormData>(purgeAction.bind(null, id), {});
  return (
    <div className="et-purge">
      <form action={run} noValidate className="et-purge-card">
        <div className="et-purge-title">Permanently delete this trashed event?</div>
        <div className="et-purge-sub">Type DELETE PERMANENTLY to confirm. Trash is empty once everything is deleted.</div>
        <div className="et-label"><span className="et-req"> *</span></div>
        <input name="confirmation" className="et-input" autoComplete="off" required aria-label="Confirmation" aria-invalid={!!state.error} placeholder="DELETE PERMANENTLY" />
        {state.error && <div role="alert" className="one-error">{state.error}</div>}
        {state.ok && <div role="status" className="one-help">{state.ok}</div>}
        <div className="et-btns">
          <button className="one-btn et-btn" type="submit" disabled={pending}>{pending ? "Deleting…" : "Delete permanently"}</button>
          <button className="one-btn one-btn-ghost et-btn" type="button" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
