"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { addParticipantAction, searchStudentsAction } from "./actions";
import { DialogCard } from "@/components/admin/dialog-card";
import type { StudentChoice } from "@/server/participants";

/** Add someone to an event: pick an existing contact, or create one from a name and email. With a Zoom guest, their session is linked in the same step. */
export function AddParticipant({ episodeId, participant, link, ghost }: { episodeId: number; participant?: { id: string; name: string | null; email: string | null }; link?: boolean; ghost?: boolean }) {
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
  const ready = mode === "existing" ? !!picked : name.trim() && email.trim();
  const save = () => start(async () => {
    const r = await addParticipantAction(episodeId, { ...(participant ? { participant_id: participant.id } : {}), ...(mode === "existing" ? { student_id: picked!.id } : { full_name: name, email }) });
    setMsg(r);
    if (r.ok) { setOpen(false); router.refresh(); }
  });
  const trigger = link
    ? <button type="button" className="rv-link" onClick={() => setOpen(true)}>Add as participant</button>
    : <button type="button" className={ghost ? "one-btn one-btn-ghost" : "one-btn"} onClick={() => setOpen(true)}>{participant ? "Add as participant" : "Add participant"}</button>;
  return (
    <>
      {trigger}
      <DialogCard open={open} onOpenChange={setOpen} title={participant ? `Add ${participant.name || "this Zoom participant"} as a participant` : "Add participant"} sub="Adds a person who joined the Zoom without registering, or who needs a seat.">
        <div role="radiogroup" aria-label="Who to add" className="ap-modes">
          <label className={`one-badge ${mode === "existing" ? "one-badge-ok" : "one-badge-muted"}`}><input type="radio" className="sr-only" checked={mode === "existing"} onChange={() => setMode("existing")} />Existing contact</label>
          <label className={`one-badge ${mode === "new" ? "one-badge-ok" : "one-badge-muted"}`}><input type="radio" className="sr-only" checked={mode === "new"} onChange={() => setMode("new")} />New contact</label>
        </div>
        {mode === "existing" ? (
          <>
            <div className="ap-field">
              <label htmlFor={`aps-${participant?.id ?? "x"}`}>Search contacts<span className="cf-req" aria-hidden="true"> *</span></label>
              <input id={`aps-${participant?.id ?? "x"}`} className="cf-input" value={q} maxLength={150} placeholder="Name, email or phone" onChange={(e) => { setQ(e.target.value); setPicked(null); }} />
              <div className="cf-help">Type at least 2 letters.</div>
            </div>
            {(shown.length > 0 || q.trim().length >= 2) && (
              <div className="ap-results" aria-label="Matching contacts">
                <b>Matching contacts</b>
                {shown.map((sx) => (
                  <button key={sx.id} type="button" className={`ap-hit${picked?.id === sx.id ? " ap-hit-on" : ""}`} disabled={sx.already_registered && !participant} onClick={() => setPicked(sx)}>
                    {sx.full_name || "No name"}{sx.already_registered ? (participant ? " · registered, will link the session" : " · already registered") : ""} · {[sx.email, sx.college].filter(Boolean).join(" · ")}
                  </button>
                ))}
                {shown.length === 0 && <div className="cf-help">No contact matches. Choose “New contact” to create one.</div>}
              </div>
            )}
          </>
        ) : (
          <div className="ap-new">
            <div className="ap-field"><label htmlFor="ap-name">Full name<span className="cf-req" aria-hidden="true"> *</span></label><input id="ap-name" className="cf-input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
            <div className="ap-field"><label htmlFor="ap-email">Email<span className="cf-req" aria-hidden="true"> *</span></label><input id="ap-email" type="email" className="cf-input" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} /></div>
          </div>
        )}
        <div className="ap-note">New contact asks for Full name and Email. If the email already belongs to a contact, that contact is used. Other details can be filled in later from Attendee contacts. The Zoom-reported name is kept as evidence.</div>
        {msg.error && <div role="alert" className="one-error">{msg.error}</div>}
        <div className="dc-btns ap-btns">
          <button type="button" className="one-btn" disabled={!ready || pending} onClick={save}>{pending ? "Adding…" : participant ? "Add and link session" : "Add participant"}</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </DialogCard>
    </>
  );
}
