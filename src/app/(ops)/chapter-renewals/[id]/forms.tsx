"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { allowAccessAction, extendTermAction, recordRenewalAction, suspendAction, type RenewalState } from "../actions";

type Props = { id: string; name: string; seats: number; seatsUsed: number; defaultStart: string; defaultEnd: string; price: number; today: string; suspended: boolean };
const fmt = (n: number) => n.toLocaleString("en-IN");
const dayYear = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function Field({ label, req, hint, children }: { label: string; req?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="cr-field">
      <span className="cr-label">{label}{req && <span className="cr-req"> *</span>}</span>
      {children}
      {hint && <span className="cr-hint">{hint}</span>}
    </label>
  );
}
function Actions({ pending, label }: { pending: boolean; label: string }) {
  return (
    <div className="cr-actions">
      <Link className="one-btn one-btn-ghost cr-btn" href="/chapter-renewals">Cancel</Link>
      <button className="one-btn cr-btn" type="submit" disabled={pending}>{pending ? "Saving…" : label}</button>
    </div>
  );
}
function Err({ state }: { state: RenewalState }) {
  return state.error ? <div className="one-error cr-err" role="alert">{state.error}</div> : null;
}

export function RecordForm(p: Props) {
  const [state, action, pending] = useActionState(recordRenewalAction.bind(null, p.id), {});
  const [seats, setSeats] = useState(String(p.seats));
  const n = Number(seats) || 0;
  const due = n * p.price;
  return (
    <form action={action} className="cr-card" noValidate>
      <div className="cr-card-t">Renew {p.name}</div>
      <div className="cr-card-d">Record the offline payment. The new term starts the day after the current one ends.</div>
      <div className="cr-fields">
        <Field label="New term starts" req><input className="cr-in" type="date" name="termStart" defaultValue={p.defaultStart} required /></Field>
        <Field label="New term ends (52 weeks)" req hint="Change only with a reason in the note."><input className="cr-in" value={dayYear(p.defaultEnd)} readOnly aria-readonly="true" /></Field>
        <Field label="Seats" req hint={`Now ${p.seats}. ${p.seatsUsed} students use seats.`}><input className="cr-in" type="number" name="seats" min={1} value={seats} onChange={(e) => setSeats(e.target.value)} required /></Field>
        <div className="cr-due"><span className="cr-muted">Amount due, calculated</span><span className="cr-strong">{n} seats x Rs {fmt(p.price)} = Rs {fmt(due)}</span></div>
        <div className="cr-note">No gateway charge. The college pays offline. Prices do not include GST.</div>
        <Field label="Amount received (Rs)" req hint="Must match the amount due. If it differs, a note is required and the record is flagged."><input className="cr-in" type="number" name="amountReceived" min={0} placeholder={String(due)} required /></Field>
        <Field label="Payment date" req><input className="cr-in" type="date" name="paidOn" defaultValue={p.today} required /></Field>
        <Field label="Payment reference" req><input className="cr-in" name="reference" placeholder="NEFT 000000" required /></Field>
        <Field label="Note"><input className="cr-in" name="note" placeholder="Optional" /></Field>
      </div>
      <Err state={state} />
      <Actions pending={pending} label="Record renewal" />
    </form>
  );
}

export function ExtendForm(p: Props) {
  const [state, action, pending] = useActionState(extendTermAction.bind(null, p.id), {});
  return (
    <form action={action} className="cr-card" noValidate>
      <div className="cr-card-t">Extend the term</div>
      <div className="cr-card-d">The term is 52 weeks. Extend it by hand only with a reason. It is logged.</div>
      <div className="cr-fields">
        <Field label="New end date" req><input className="cr-in" type="date" name="newEnd" required /></Field>
        <Field label="Reason" req><input className="cr-in" name="reason" placeholder="Sessions cancelled for three weeks" required /></Field>
      </div>
      <Err state={state} />
      <Actions pending={pending} label="Extend term" />
    </form>
  );
}

export function AllowForm(p: Props) {
  const [state, action, pending] = useActionState(allowAccessAction.bind(null, p.id), {});
  return (
    <form action={action} className="cr-card" noValidate>
      <div className="cr-card-t">Allow access for a limited time</div>
      <div className="cr-card-d">For a disputed invoice. Access continues until the end date, then stops by itself. It is logged.</div>
      <div className="cr-fields">
        <Field label="Access until" req><input className="cr-in" type="date" name="until" required /></Field>
        <Field label="Reason" req><input className="cr-in" name="reason" placeholder="Invoice under discussion" required /></Field>
      </div>
      <Err state={state} />
      <Actions pending={pending} label="Allow access" />
    </form>
  );
}

export function SuspendForm(p: Props) {
  const [state, action, pending] = useActionState(suspendAction.bind(null, p.id), {});
  return (
    <form action={action} className="cr-card" noValidate>
      <div className="cr-card-t">Suspend this chapter</div>
      <div className="cr-card-d">Students see &quot;Your college membership is suspended. Check with your college admin.&quot; Use for a bounced payment.</div>
      <div className="cr-fields">
        <Field label="Reason" req><input className="cr-in" name="reason" placeholder="Cheque bounced" required /></Field>
      </div>
      <Err state={state} />
      <Actions pending={pending} label="Suspend chapter" />
    </form>
  );
}
