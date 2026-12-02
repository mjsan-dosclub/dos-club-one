"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toggleRegistrationAction, unarchiveAction, type SimpleState } from "./actions";

/** Row buttons for an event. Nothing here pops up a browser dialog; destructive steps are on their own confirm pages. */
export function RowActions({ id, open, archived, past, canDelete, canArchive }: { id: number; open: boolean; archived: boolean; past: boolean; canDelete: boolean; canArchive: boolean }) {
  const [state, setState] = useState<SimpleState>({});
  const [pending, start] = useTransition();
  const go = (fn: () => Promise<SimpleState>) => start(async () => setState(await fn()));
  return (
    <div className="seat-actions">
      <Link className="one-btn one-btn-ghost" href={`/events/${id}/roster`}>Attendees</Link>
      {past && <Link className="one-btn one-btn-ghost" href={`/events/${id}/attendance`}>Attendance</Link>}
      {!archived && <Link className="one-btn one-btn-ghost" href={`/events/${id}/edit`}>Edit</Link>}
      {!archived && !past && <button className="one-btn one-btn-ghost" type="button" disabled={pending} onClick={() => go(() => toggleRegistrationAction(id, !open))}>{open ? "Close registration" : "Open registration"}</button>}
      {canArchive && <Link className="one-btn one-btn-ghost" href={`/events/${id}/archive`}>Archive</Link>}
      {archived && <button className="one-btn one-btn-ghost" type="button" disabled={pending} onClick={() => go(() => unarchiveAction(id))}>Unarchive</button>}
      {canDelete && <Link className="one-btn one-btn-danger" href={`/events/${id}/trash`}>Delete</Link>}
      {state.error && <span role="alert" className="one-error">{state.error}</span>}
    </div>
  );
}
