"use client";
import { useRouter } from "next/navigation";
import { useActionState, useMemo, useState, useTransition } from "react";
import { DialogCard } from "@/components/admin/dialog-card";
import { AddParticipant } from "../../add-participant";
import { adjustAction, duplicateAction, matchAction, type AttState } from "./actions";

const Msg = ({ s }: { s: AttState }) => <>{s.error && <div role="alert" className="one-error">{s.error}</div>}{s.ok && <div role="status" className="cf-help">{s.ok}</div>}</>;
const req = <span className="cf-req" aria-hidden="true"> *</span>;

/** Correct one attendee's status (board 27b). A reason is required and goes to the audit history. */
export function RowAdjust({ episodeId, episodeNumber, registrationId, name, adjusted }: { episodeId: number; episodeNumber: number | null; registrationId: number; name: string; adjusted: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const router = useRouter();
  const [s, setS] = useState<AttState>({});
  const [pending, start] = useTransition();
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await adjustAction(episodeId, registrationId, {}, fd);
      setS(r);
      if (r.ok) { setOpen(false); setReason(""); router.refresh(); }
    });
  };
  return (
    <>
      <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(true)}>{adjusted ? "Change" : "Adjust"}</button>
      <DialogCard open={open} onOpenChange={setOpen} title={`${name} · Episode ${episodeNumber ?? ""}`.trim()} className="at-dlg at-dlg-26"
        sub="Use this when Zoom did not record them correctly, for example they joined from a direct Zoom registration. The reason is saved in the event’s audit history and the Zoom evidence is kept.">
        <form onSubmit={submit} noValidate>
          <div className="at-form">
            <div className="at-field"><label htmlFor={`st-${registrationId}`}>Attendance{req}</label>
              <select id={`st-${registrationId}`} name="status" className="cf-input" defaultValue="present">
                <option value="present">Present</option><option value="partial">Partial</option><option value="absent">Absent</option>{adjusted && <option value="clear">Use Zoom evidence</option>}
              </select></div>
            <div className="at-field"><label htmlFor={`rs-${registrationId}`}>Reason{req}</label>
              <input id={`rs-${registrationId}`} name="reason" className="cf-input" minLength={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Joined via direct Zoom registration as 'Kavya R'" />
              <div className="cf-help">Minimum 3 characters, up to 1000.</div></div>
          </div>
          {s.error && <div role="alert" className="one-error">{s.error}</div>}
          <div className="dc-btns at-btns">
            <button className="one-btn" type="submit" disabled={pending || reason.trim().length < 3}>Save attendance</button>
            <button className="one-btn one-btn-ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      </DialogCard>
    </>
  );
}

type P = { id: string; name: string | null; email: string | null; duration_seconds: number };
type Reg = { registration_id: number; full_name: string; email: string };

/** One person from the Zoom report who is not matched yet (board 27c): link to a registration, mark a duplicate, or add as a participant. */
export function ReviewCard({ episodeId, p, registrations, others }: { episodeId: number; p: P; registrations: Reg[]; others: P[] }) {
  const [panel, setPanel] = useState<"link" | "dup" | null>(null);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Reg | null>(null);
  const [m, runMatch, matching] = useActionState<AttState, FormData>(matchAction.bind(null, episodeId, p.id), {});
  const [d, runDup, dupBusy] = useActionState<AttState, FormData>(duplicateAction.bind(null, episodeId, p.id, "exclude"), {});
  const hits = useMemo(() => {
    const f = q.trim().toLowerCase();
    return f.length < 2 ? [] : registrations.filter((r) => `${r.full_name} ${r.email}`.toLowerCase().includes(f)).slice(0, 8);
  }, [q, registrations]);
  const toggle = (k: "link" | "dup") => setPanel(panel === k ? null : k);
  return (
    <div className="one-card at-card">
      <div className="at-card-head">
        <b>{p.name || "Unnamed participant"}</b>
        <div className="at-card-sub">{p.email || "No email returned"} · {Math.round(p.duration_seconds / 60)} minutes</div>
        <div className="at-card-btns">
          <button type="button" className="one-btn one-btn-ghost" aria-expanded={panel === "link"} onClick={() => toggle("link")}>Link / combine time</button>
          {others.length > 0 && <button type="button" className="one-btn one-btn-ghost" aria-expanded={panel === "dup"} onClick={() => toggle("dup")}>Mark duplicate</button>}
          <AddParticipant episodeId={episodeId} participant={{ id: p.id, name: p.name, email: p.email }} ghost />
        </div>
      </div>
      {panel === "link" && (
        <form action={runMatch} className="at-reveal" noValidate>
          <input type="hidden" name="registration_id" value={picked?.registration_id ?? ""} />
          <div className="at-field"><label htmlFor={`rv-${p.id}`}>Link to registration<span className="at-opt"> optional</span></label>
            <input id={`rv-${p.id}`} className="cf-input" placeholder="Search registrations by name or email" autoComplete="off" value={picked ? `${picked.full_name} · ${picked.email}` : q} onChange={(e) => { setQ(e.target.value); setPicked(null); }} /></div>
          {hits.length > 0 && !picked && (
            <div className="ap-results" role="listbox" aria-label="Matching registrations">
              {hits.map((r) => <button key={r.registration_id} type="button" role="option" aria-selected={false} className="ap-hit" onClick={() => setPicked(r)}>{r.full_name} · {r.email}</button>)}
            </div>
          )}
          <div className="dc-btns at-btns"><button className="one-btn" type="submit" disabled={!picked || matching}>Link</button></div>
        </form>
      )}
      {panel === "dup" && (
        <form action={runDup} className="at-reveal" noValidate>
          <div className="at-form">
            <div className="at-field"><label htmlFor={`dup-${p.id}`}>Original record{req}</label>
              <select id={`dup-${p.id}`} name="target_id" className="cf-input"><option value="">Choose the original…</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name || "Unnamed"} · {o.email || "no email"} · {Math.round(o.duration_seconds / 60)} min</option>)}</select></div>
            <div className="at-field"><label htmlFor={`why-${p.id}`}>Reason{req}</label>
              <input id={`why-${p.id}`} name="reason" className="cf-input" placeholder="e.g. Same person rejoined" /><div className="cf-help">Saved in the audit history.</div></div>
          </div>
          <div className="dc-btns at-btns"><button className="one-btn" type="submit" disabled={dupBusy}>Exclude duplicate</button></div>
        </form>
      )}
      <Msg s={m} /><Msg s={d} />
    </div>
  );
}

/** A record excluded as a duplicate (board 27c): shows the original and can be restored for review. */
export function DuplicateCard({ episodeId, p, original }: { episodeId: number; p: P & { review_note: string | null }; original: string }) {
  const [s, run, busy] = useActionState<AttState, FormData>(duplicateAction.bind(null, episodeId, p.id, "restore"), {});
  return (
    <form action={run} className="one-card at-card at-card-sm" noValidate>
      <div className="at-dup">
        <span className="at-dup-text"><b>{p.name || "Unnamed participant"}</b> · original record: {original}</span>
        <input type="hidden" name="reason" value="Restored for review" />
        <button className="one-btn one-btn-ghost" type="submit" disabled={busy}>Restore for review</button>
      </div>
      <Msg s={s} />
    </form>
  );
}
