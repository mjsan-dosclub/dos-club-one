"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { unarchiveAction } from "../actions";

/** The "⋯" menu on a Past events row: the other actions for the event (Attendance, Edit, Archive or Unarchive, Delete). */
export function PastRowMenu({ id, archived, canArchive, canDelete }: { id: number; archived: boolean; canArchive: boolean; canDelete: boolean }) {
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  return (
    <details className="pe-more">
      <summary aria-label="More actions">⋯</summary>
      <div className="pe-menu" role="menu">
        <Link role="menuitem" href={`/events/${id}/attendance`}>Attendance</Link>
        {!archived && <Link role="menuitem" href={`/events/${id}/edit`}>Edit</Link>}
        {canArchive && <Link role="menuitem" href={`/events/${id}/archive`}>Archive</Link>}
        {archived && <button role="menuitem" type="button" disabled={pending} onClick={() => start(async () => { const r = await unarchiveAction(id); if (r.error) setErr(r.error); else window.location.reload(); })}>Unarchive</button>}
        {canDelete && <Link role="menuitem" className="pe-danger" href={`/events/${id}/trash`}>Delete</Link>}
        {err && <span role="alert" className="one-error">{err}</span>}
      </div>
    </details>
  );
}
