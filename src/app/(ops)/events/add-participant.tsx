"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { addParticipantAction, searchStudentsAction } from "./actions";
import type { StudentChoice } from "@/server/participants";

/** Add someone to an event: pick an existing contact, or create one from a name and email. With a Zoom guest, their session is linked in the same step. */
export function AddParticipant({ episodeId, participant, link }: { episodeId: number; participant?: { id: string; name: string | null; email: string | null }; link?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"existing" | "new">(participant ? "new" : "existing");
  const [q, setQ] = useState(participant?.email || participant?.name || "");
  const [results, setResults] = useState<StudentChoice[]>([]);
  const [picked, setPicked] = useState<StudentChoice | null>(null);
  const [name, setName] = useState(participant?.name ?? "");
  const [email, setEmail] = useState(participant?.email ?? "");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open || mode !== "existing" || q.trim().length < 2) return;
    const t = setTimeout(async () => { const r = await searchStudentsAction(q, episodeId); setResults(r.students); if (r.error) setMsg({ error: r.error }); }, 250);
    return () => clearTimeout(t);
  }, [q, mode, open, episodeId]);

  const shown = q.trim().length >= 2 ? results : [];
  if (!open) return link
    ? <button type="button" className="rv-link" onClick={() => setOpen(true)}>Add as participant</button>
    : <button type="button" className="one-btn" onClick={() => setOpen(true)}>{participant ? "Add as participant" : "Add participant"}</button>;
  const ready = mode === "existing" ? !!picked : name.trim() && email.trim();
  const save = () => start(async () => {
    const r = await addParticipantAction(episodeId, { ...(participant ? { participant_id: participant.id } : {}), ...(mode === "existing" ? { student_id: picked!.id } : { full_name: name, email }) });
    setMsg(r);
    if (r.ok) { setOpen(false); router.refresh(); }
  });

  return (
    <div className="one-card" style={{ marginTop: 8 }}>
      <b>{participant ? `Add ${participant.name || "this Zoom participant"} as a participant` : "Add participant"}</b>
      <div role="radiogroup" aria-label="Who to add" className="seat-actions" style={{ margin: "8px 0" }}>
        <label><input type="radio" checked={mode === "existing"} onChange={() => setMode("existing")} /> Existing contact</label>
        <label><input type="radio" checked={mode === "new"} onChange={() => setMode("new")} /> New contact</label>
      </div>
      {mode === "existing" ? (
        <>
          <div className="one-field"><label htmlFor={`aps-${participant?.id ?? "x"}`}>Search contacts</label>
            <input id={`aps-${participant?.id ?? "x"}`} className="one-input" value={q} maxLength={150} placeholder="Name, email or phone" onChange={(e) => { setQ(e.target.value); setPicked(null); }} /></div>
          <ul className="ev-list" aria-label="Matching contacts">
            {shown.map((s) => (
              <li key={s.id}><button type="button" className={`one-btn ${picked?.id === s.id ? "" : "one-btn-ghost"}`} disabled={s.already_registered && !participant} onClick={() => setPicked(s)}>
                {s.full_name || "No name"}{s.already_registered ? (participant ? " · registered, will link the session" : " · already registered") : ""} <span className="one-muted">· {[s.email, s.college].filter(Boolean).join(" · ")}</span>
              </button></li>
            ))}
            {q.trim().length >= 2 && shown.length === 0 && <li className="one-help">No contact matches. Choose &ldquo;New contact&rdquo; to create one.</li>}
            {q.trim().length < 2 && <li className="one-help">Type at least 2 letters.</li>}
          </ul>
        </>
      ) : (
        <div className="one-grid-2">
          <div className="one-field"><label htmlFor="ap-name">Full name</label><input id="ap-name" className="one-input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
          <div className="one-field"><label htmlFor="ap-email">Email</label><input id="ap-email" type="email" className="one-input" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} /></div>
          <p className="one-help">If this email already belongs to a contact, that contact is used.</p>
        </div>
      )}
      {msg.error && <div role="alert" className="one-error">{msg.error}</div>}
      <div className="seat-actions">
        <button type="button" className="one-btn" disabled={!ready || pending} onClick={save}>{pending ? "Adding…" : participant ? "Add and link session" : "Add participant"}</button>
        <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
