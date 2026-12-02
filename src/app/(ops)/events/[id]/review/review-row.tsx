"use client";
import { useActionState, useMemo, useState } from "react";
import { AddParticipant } from "../../add-participant";
import { duplicateAction, matchAction, type AttState } from "../attendance/actions";

type P = { id: string; name: string | null; email: string | null; duration_seconds: number };
type Reg = { registration_id: number; full_name: string; email: string };

/** One person from the Zoom report who is not matched yet (OSF "Participants needing review"): search a registration to link them, or mark a repeat entry as a duplicate. */
export function ReviewRow({ episodeId, p, registrations, others }: { episodeId: number; p: P; registrations: Reg[]; others: P[] }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Reg | null>(null);
  const [open, setOpen] = useState(false);
  const [dup, setDup] = useState(false);
  const [m, runMatch, matching] = useActionState<AttState, FormData>(matchAction.bind(null, episodeId, p.id), {});
  const [d, runDup, dupBusy] = useActionState<AttState, FormData>(duplicateAction.bind(null, episodeId, p.id, "exclude"), {});
  const hits = useMemo(() => {
    const f = q.trim().toLowerCase();
    return f.length < 2 ? [] : registrations.filter((r) => `${r.full_name} ${r.email}`.toLowerCase().includes(f)).slice(0, 8);
  }, [q, registrations]);
  return (
    <div className="rv-row">
      <div className="rv-who"><b>{p.name || "Unnamed participant"}</b><div className="one-muted dt-sub">{p.email || "No email returned"} · {Math.round(p.duration_seconds / 60)} minutes</div></div>
      <form action={runMatch} className="rv-act" noValidate>
        <input type="hidden" name="registration_id" value={picked?.registration_id ?? ""} />
        <div className="rv-search">
          <label htmlFor={`rv-${p.id}`} className="sr-only">Search registrations</label>
          <input id={`rv-${p.id}`} className="one-input" placeholder="Search registrations by name or email" value={picked ? `${picked.full_name} · ${picked.email}` : q} autoComplete="off"
            onChange={(e) => { setQ(e.target.value); setPicked(null); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
          {open && hits.length > 0 && !picked && (
            <ul className="rv-list" role="listbox" aria-label="Matching registrations">
              {hits.map((r) => <li key={r.registration_id} role="option" aria-selected={false}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setPicked(r); setOpen(false); }}>{r.full_name}<span className="one-muted"> · {r.email}</span></button></li>)}
            </ul>
          )}
        </div>
        <button className="one-btn" type="submit" disabled={!picked || matching}>Link / combine time</button>
        {others.length > 0 && <button className="one-btn one-btn-ghost" type="button" onClick={() => setDup(!dup)} aria-expanded={dup}>Mark duplicate</button>}
      </form>
      {dup && (
        <form action={runDup} className="rv-dup" noValidate>
          <div className="one-field"><label htmlFor={`dup-${p.id}`}>Original record</label>
            <select id={`dup-${p.id}`} name="target_id" className="one-input"><option value="">Choose the original…</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name || "Unnamed"} · {o.email || "no email"} · {Math.round(o.duration_seconds / 60)} min</option>)}</select></div>
          <div className="one-field"><label htmlFor={`why-${p.id}`}>Reason (saved in the audit history)</label><input id={`why-${p.id}`} name="reason" className="one-input" placeholder="e.g. Same person rejoined" /></div>
          <div className="seat-actions"><button className="one-btn one-btn-danger" type="submit" disabled={dupBusy}>Exclude duplicate</button><button className="one-btn one-btn-ghost" type="button" onClick={() => setDup(false)}>Cancel</button></div>
        </form>
      )}
      <div className="one-help rv-note">Registered directly in Zoom and not in this list? <AddParticipant episodeId={episodeId} participant={{ id: p.id, name: p.name, email: p.email }} link /></div>
      {m.error && <div role="alert" className="one-error">{m.error}</div>}
      {m.ok && <div role="status" className="one-help">{m.ok}</div>}
      {d.error && <div role="alert" className="one-error">{d.error}</div>}
      {d.ok && <div role="status" className="one-help">{d.ok}</div>}
    </div>
  );
}
