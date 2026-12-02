"use client";
import { useState, useTransition } from "react";
import { removeRegistrationAction, retryZoomAction, withdrawAction, type SimpleState } from "../../actions";

export function RosterActions({ episodeId, registrationId, studentId, canWithdraw, canRemove, canRetryZoom }: { episodeId: number; registrationId: number; studentId: number; canWithdraw: boolean; canRemove: boolean; canRetryZoom: boolean }) {
  const [ask, setAsk] = useState<null | "withdraw" | "remove">(null);
  const [state, setState] = useState<SimpleState>({});
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<SimpleState>) => start(async () => { setState(await fn()); setAsk(null); });
  if (ask) {
    return (
      <div className="seat-inline">
        <span className="one-sub">{ask === "withdraw" ? "Stop WhatsApp updates for this student?" : "Remove this registration?"}</span>
        <button className="one-btn" type="button" disabled={pending} onClick={() => go(() => (ask === "withdraw" ? withdrawAction(episodeId, registrationId) : removeRegistrationAction(episodeId, studentId)))}>Yes</button>
        <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsk(null)}>Cancel</button>
      </div>
    );
  }
  return (
    <div className="seat-actions">
      {canRetryZoom && <button className="one-btn one-btn-ghost" type="button" disabled={pending} onClick={() => go(() => retryZoomAction(episodeId, registrationId))}>Register with Zoom</button>}
      {canWithdraw && <button className="one-btn one-btn-ghost" type="button" onClick={() => setAsk("withdraw")}>Stop WhatsApp</button>}
      {canRemove && <button className="one-btn one-btn-danger" type="button" onClick={() => setAsk("remove")}>Remove</button>}
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
      {state.ok && <span role="status" className="one-help">{state.ok}</span>}
    </div>
  );
}
