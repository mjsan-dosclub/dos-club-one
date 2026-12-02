"use client";
import { useActionState, useMemo, useState, useTransition } from "react";
import { ImageField } from "../../image-field";
import { deleteAwardAction, saveAwardAction, type AwardState } from "./actions";

type Attendee = { registration_id: number; full_name: string; email: string; college: string | null };
type Saved = { registration_id: number | null; display_name: string; college: string | null; stat: string | null; photo_url: string | null; consent_confirmed: boolean; is_published: boolean };
type Suggestion = { registration_id: number; display_name: string; college: string | null; stat: string } | null;

export function AwardCard({ episodeId, award, name, help, saved, suggestion, attendees }: { episodeId: number; award: string; name: string; help: string; saved: Saved | null; suggestion: Suggestion; attendees: Attendee[] }) {
  const [reg, setReg] = useState(saved?.registration_id ? String(saved.registration_id) : "");
  const [display, setDisplay] = useState(saved?.display_name ?? "");
  const [college, setCollege] = useState(saved?.college ?? "");
  const [stat, setStat] = useState(saved?.stat ?? "");
  const [consent, setConsent] = useState(saved?.consent_confirmed ?? false);
  const [published, setPublished] = useState(saved?.is_published ?? false);
  const [find, setFind] = useState("");
  const [state, run, pending] = useActionState<AwardState, FormData>(saveAwardAction.bind(null, episodeId, award), {});
  const [removing, startRemove] = useTransition();
  const [removed, setRemoved] = useState<AwardState>({});
  const shown = useMemo(() => { const f = find.trim().toLowerCase(); return (f ? attendees.filter((a) => `${a.full_name} ${a.email}`.toLowerCase().includes(f)) : attendees).slice(0, 200); }, [find, attendees]);

  const pick = (id: string) => { setReg(id); const a = attendees.find((x) => String(x.registration_id) === id); if (a) { setDisplay(a.full_name || display); setCollege(a.college ?? ""); } };
  const useSuggestion = () => { if (!suggestion) return; setReg(String(suggestion.registration_id)); setDisplay(suggestion.display_name); setCollege(suggestion.college ?? ""); setStat(suggestion.stat); };

  return (
    <form action={run} className="one-card" style={{ marginBottom: 14 }} noValidate>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div><h3 style={{ margin: 0 }}>{name}</h3><div className="one-help">{help}</div></div>
        {saved && <span className={`one-badge ${saved.is_published ? "one-badge-ok" : "one-badge-muted"}`}>{saved.is_published ? "On the website" : "Not shown"}</span>}
      </div>
      {suggestion && String(suggestion.registration_id) !== reg && (
        <p className="one-help" style={{ marginTop: 10 }}>Suggested: <b>{suggestion.display_name}</b>{suggestion.college ? `, ${suggestion.college}` : ""} · {suggestion.stat} <button type="button" className="one-btn one-btn-ghost" onClick={useSuggestion}>Use suggestion</button></p>
      )}
      <input type="hidden" name="registration_id" value={reg} />
      <div className="one-grid-2" style={{ marginTop: 10 }}>
        <div className="one-field">
          <label htmlFor={`find-${award}`}>Student (search attendees)</label>
          <input id={`find-${award}`} className="one-input" value={find} placeholder="Type a name or email to narrow the list" onChange={(e) => setFind(e.target.value)} />
        </div>
        <div className="one-field">
          <label htmlFor={`stu-${award}`}>Student</label>
          <select id={`stu-${award}`} className="one-input" value={reg} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose…</option>
            {shown.map((a) => <option key={a.registration_id} value={a.registration_id}>{a.full_name}{a.college ? ` · ${a.college}` : ""}</option>)}
          </select>
        </div>
        <div className="one-field"><label htmlFor={`dn-${award}`}>Name shown <span className="one-req">*</span></label><input id={`dn-${award}`} name="display_name" className="one-input" value={display} maxLength={120} onChange={(e) => setDisplay(e.target.value)} /></div>
        <div className="one-field"><label htmlFor={`co-${award}`}>College</label><input id={`co-${award}`} name="college" className="one-input" value={college} maxLength={160} onChange={(e) => setCollege(e.target.value)} /></div>
      </div>
      <div className="one-field"><label htmlFor={`st-${award}`}>Highlight</label><input id={`st-${award}`} name="stat" className="one-input" value={stat} maxLength={80} placeholder={award === "most_interactive" ? "e.g. Asked 4 questions in the Q&A" : ""} onChange={(e) => setStat(e.target.value)} /></div>
      <ImageField name="photo_url" label="Student photo" kind="profile" current={saved?.photo_url ?? ""} help="Square. JPG, PNG or WebP." />
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}><input type="checkbox" name="consent_confirmed" checked={consent} onChange={(e) => { setConsent(e.target.checked); if (!e.target.checked) setPublished(false); }} /> The student agreed to be featured on the website and with their photo.</label>
      <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}><input type="checkbox" name="is_published" disabled={!consent} checked={published} onChange={(e) => setPublished(e.target.checked)} /> Show on the home page</label>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {(state.ok || removed.ok) && <div role="status" className="one-help">{state.ok ?? removed.ok}</div>}
      {removed.error && <div role="alert" className="one-error">{removed.error}</div>}
      <div className="seat-actions" style={{ marginTop: 10 }}>
        <button className="one-btn" type="submit" disabled={pending || !display.trim()}>{pending ? "Saving…" : "Save"}</button>
        {saved && <button type="button" className="one-btn one-btn-ghost" disabled={removing} onClick={() => startRemove(async () => setRemoved(await deleteAwardAction(episodeId, award)))}>Remove</button>}
      </div>
    </form>
  );
}
