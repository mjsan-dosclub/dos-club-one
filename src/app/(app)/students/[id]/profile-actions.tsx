"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { DialogCard } from "@/components/admin/dialog-card";
import { changeStatusAction, deactivateAction, editDetailsAction, reactivateAction, recycleAction, resetRegistrationAction } from "./actions";

type Opt = { id: string; label: string };
type P = {
  id: string; code: string;
  details: { name: string; email: string; phone: string; departmentId: string; degreeId: string; graduationYear: number; linkedin: string | null; github: string | null };
  statusId: string; hasAccount: boolean; deactivated: boolean; canReactivate: boolean;
  options: { departments: Opt[]; degrees: Opt[]; statuses: Opt[] };
};
type Which = null | "edit" | "status" | "deactivate" | "recycle" | "reset";

function Field({ label, req, hint, children }: { label: string; req?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label className="cr-field">
      <span className="cr-label">{label}{req && <span className="cr-req"> *</span>}</span>
      {children}
      {hint && <span className="cr-hint">{hint}</span>}
    </label>
  );
}

function Btns({ label, danger, pending, onCancel }: { label: string; danger?: boolean; pending: boolean; onCancel: () => void }) {
  return (
    <div className="cr-actions">
      <button type="button" className="one-btn one-btn-ghost" onClick={onCancel}>Cancel</button>
      <button type="submit" className="one-btn" disabled={pending} data-danger={danger ? "true" : undefined}>{pending ? "Saving…" : label}</button>
    </div>
  );
}

export function ProfileActions(p: P) {
  const router = useRouter();
  const [open, setOpen] = useState<Which>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [v, setV] = useState({ fullName: p.details.name, email: p.details.email, phone: p.details.phone, departmentId: p.details.departmentId, degreeId: p.details.degreeId, graduationYear: String(p.details.graduationYear), linkedinUrl: p.details.linkedin ?? "", githubUrl: p.details.github ?? "" });
  const [statusId, setStatusId] = useState(p.statusId);
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  const years = Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - 5 + i);
  if (!years.includes(p.details.graduationYear)) years.push(p.details.graduationYear);

  const close = () => { setOpen(null); setError(null); setReason(""); setTyped(""); };
  const go = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, then?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return setError(r.error);
      close();
      if (then) then();
      else router.refresh();
    });

  return (
    <>
      <div className="stp-actions">
        <button type="button" className="one-btn" onClick={() => setOpen("edit")}>Edit details</button>
        <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen("status")}>Change status</button>
        {p.hasAccount && !p.deactivated && <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen("reset")}>Reset registration</button>}
        {p.hasAccount && !p.deactivated && <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen("deactivate")}>Deactivate sign-in</button>}
        {p.deactivated && p.canReactivate && <button type="button" className="one-btn one-btn-ghost" disabled={pending} onClick={() => go(() => reactivateAction(p.id, p.code))}>Reactivate sign-in</button>}
        <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen("recycle")}>Move to Recycle bin</button>
      </div>
      {error && !open && <div className="one-error cr-err" role="alert">{error}</div>}

      <DialogCard open={open === "edit"} onOpenChange={(o) => !o && close()} title="Edit details" className="stp-dlg">
        <form className="cr-fields" noValidate onSubmit={(e) => { e.preventDefault(); go(() => editDetailsAction(p.id, p.code, v)); }}>
          <Field label="Name" req><input className="cr-in" value={v.fullName} onChange={set("fullName")} required /></Field>
          <Field label="Email" req><input className="cr-in" type="email" value={v.email} onChange={set("email")} required /></Field>
          <Field label="Phone" req><input className="cr-in" value={v.phone} onChange={set("phone")} required /></Field>
          <Field label="Department" req><select className="cr-in" value={v.departmentId} onChange={set("departmentId")}>{p.options.departments.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>
          <Field label="Degree" req><select className="cr-in" value={v.degreeId} onChange={set("degreeId")}>{p.options.degrees.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>
          <Field label="Grad. year" req hint="Changing it changes the price tier at the next renewal."><select className="cr-in" value={v.graduationYear} onChange={set("graduationYear")}>{years.sort().map((y) => <option key={y} value={y}>{y}</option>)}</select></Field>
          <Field label="LinkedIn" req><input className="cr-in" value={v.linkedinUrl} onChange={set("linkedinUrl")} /></Field>
          <Field label="GitHub" req><input className="cr-in" value={v.githubUrl} onChange={set("githubUrl")} /></Field>
          {error && <div className="one-error cr-err" role="alert">{error}</div>}
          <Btns pending={pending} onCancel={close} label="Save changes" />
        </form>
      </DialogCard>

      <DialogCard open={open === "status"} onOpenChange={(o) => !o && close()} title="Change status" sub="Pick a status from the Student Statuses master." className="stp-dlg">
        <form className="cr-fields" noValidate onSubmit={(e) => { e.preventDefault(); go(() => changeStatusAction(p.id, p.code, statusId, reason)); }}>
          <Field label="Status" req><select className="cr-in" value={statusId} onChange={(e) => setStatusId(e.target.value)}>{p.options.statuses.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>
          <Field label="Reason"><input className="cr-in" placeholder="Optional" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} /></Field>
          {error && <div className="one-error cr-err" role="alert">{error}</div>}
          <Btns pending={pending} onCancel={close} label="Change status" />
        </form>
      </DialogCard>

      <DialogCard open={open === "reset"} onOpenChange={(o) => !o && close()} title="Reset registration" sub="The student fills the first-time form again at their next sign-in, with their earlier answers filled in. Their record, code and certificates stay. We email them that they can do the registration step now." className="stp-dlg">
        <form className="cr-fields" noValidate onSubmit={(e) => { e.preventDefault(); go(() => resetRegistrationAction(p.id, p.code)); }}>
          {error && <div className="one-error cr-err" role="alert">{error}</div>}
          <Btns pending={pending} onCancel={close} label="Reset registration" />
        </form>
      </DialogCard>

      <DialogCard open={open === "deactivate"} onOpenChange={(o) => !o && close()} title="Deactivate sign-in" sub="The student cannot sign in. Certificates and Passport stay. You can reactivate within 30 days. Type DEACTIVATE 1 to confirm." className="stp-dlg">
        <form className="cr-fields" noValidate onSubmit={(e) => { e.preventDefault(); go(() => deactivateAction(p.id, p.code, typed)); }}>
          <Field label="Confirm" req><input className="cr-in" placeholder="DEACTIVATE 1" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></Field>
          {error && <div className="one-error cr-err" role="alert">{error}</div>}
          <Btns pending={pending} onCancel={close} label="Deactivate" danger />
        </form>
      </DialogCard>

      <DialogCard open={open === "recycle"} onOpenChange={(o) => !o && close()} title="Move to Recycle bin" sub="The student leaves every list. Only a Super Admin purge deletes the record for good, from the Recycle bin." className="stp-dlg">
        <form className="cr-fields" noValidate onSubmit={(e) => { e.preventDefault(); go(() => recycleAction(p.id, p.code, reason), () => router.push("/students")); }}>
          <Field label="Reason"><input className="cr-in" placeholder="Optional" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} /></Field>
          {error && <div className="one-error cr-err" role="alert">{error}</div>}
          <Btns pending={pending} onCancel={close} label="Move to Recycle bin" danger />
        </form>
      </DialogCard>
    </>
  );
}
