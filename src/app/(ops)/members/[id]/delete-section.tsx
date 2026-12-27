"use client";
import { useState, useTransition } from "react";
import { deleteMemberAction } from "./delete-actions";

// Permanent deletion on the member's own request (DC-368). The word DELETE is typed into the page; no browser dialogs.
export function DeleteMemberSection({ memberId }: { memberId: string }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const submit = () => start(async () => {
    const res = await deleteMemberAction(memberId, word);
    if (res.ok) { setOpen(false); setError(null); } else setError(res.error);
  });
  return (
    <section className="one-card ops-delete" aria-labelledby="delete-h">
      <h2 id="delete-h" className="ops-badges-h">Delete member</h2>
      <p className="ops-badges-sub">Use only when the member has asked for it. Sign-in, profile, activity and the student record are removed for good. Payment records and certificates are kept.</p>
      {!open && <div className="ops-badge-btns"><button type="button" className="one-btn one-btn-danger" onClick={() => { setOpen(true); setWord(""); setError(null); }}>Delete member</button></div>}
      {open && (
        <div className="ops-badge-form">
          <label htmlFor="delete-word">Type DELETE to confirm <span aria-hidden="true">*</span></label>
          <input id="delete-word" className="one-input" required autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} placeholder="DELETE" aria-invalid={!!error} aria-describedby={error ? "delete-e" : undefined} />
          {error && <div id="delete-e" role="alert" className="ops-badges-err">{error}</div>}
          <div className="ops-badge-btns">
            <button type="button" className="one-btn one-btn-danger" disabled={pending || word !== "DELETE"} onClick={submit}>{pending ? "Deleting…" : "Delete permanently"}</button>
            <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
