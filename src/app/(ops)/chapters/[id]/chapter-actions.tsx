"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteAction, reactivateAction, suspendAction, type ChapterActionState } from "./actions";

/** Edit, Suspend or Reactivate, Delete. Risky ones ask first, inline (no browser pop-up). */
export function ChapterActions({ id, name, suspended }: { id: string; name: string; suspended: boolean }) {
  const [ask, setAsk] = useState<null | "suspend" | "delete">(null);
  const [state, setState] = useState<ChapterActionState>({});
  const [pending, start] = useTransition();
  const go = (fn: (id: string) => Promise<ChapterActionState>) => start(async () => { setState(await fn(id)); setAsk(null); });

  return (
    <div style={{ marginTop: 16 }}>
      {state.error && <div role="alert" className="one-error" style={{ marginBottom: 8 }}>{state.error}</div>}
      {ask ? (
        <div className="seat-inline">
          <span className="one-sub">{ask === "suspend" ? `Suspend ${name}? Its students are blocked and its college admin can only look.` : `Delete ${name}? It moves to Deleted chapters and can be restored.`}</span>
          <button className="one-btn" type="button" disabled={pending} onClick={() => go(ask === "suspend" ? suspendAction : deleteAction)}>{ask === "suspend" ? "Yes, suspend" : "Yes, delete"}</button>
          <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsk(null)}>Cancel</button>
        </div>
      ) : (
        <div className="seat-actions">
          <Link className="one-btn one-btn-ghost" href={`/chapters/${id}/edit`}>Edit chapter</Link>
          {suspended ? (
            <button className="one-btn" type="button" disabled={pending} onClick={() => go(reactivateAction)}>Reactivate chapter</button>
          ) : (
            <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsk("suspend")}>Suspend chapter</button>
          )}
          <button className="one-btn one-btn-danger" type="button" onClick={() => setAsk("delete")}>Delete chapter</button>
        </div>
      )}
    </div>
  );
}
