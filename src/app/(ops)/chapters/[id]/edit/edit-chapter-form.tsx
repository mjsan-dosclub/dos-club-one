"use client";
import { DatePicker } from "@/components/admin/date-picker";
import Link from "next/link";
import { useActionState } from "react";
import { updateChapterAction, type EditState } from "../actions";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;
const Opt = () => <span className="one-muted" style={{ fontWeight: 400 }}> optional</span>;
type D = { collegeName: string; website: string; seats: string; startsOn: string; adminName: string; extraEmail: string; paymentRef: string; complimentary: string };

export function EditChapterForm({ id, seatsUsed, defaults, adminEmail }: { id: string; seatsUsed: number; defaults: D; adminEmail: string }) {
  const [state, action, pending] = useActionState<EditState, FormData>(updateChapterAction.bind(null, id), {});
  const e = state.errors ?? {};
  const v = { ...defaults, ...(state.values ?? {}) };
  return (
    <form action={action} className="one-card" style={{ maxWidth: 760, padding: 28 }} noValidate>
      {e.form && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{e.form}</div>}
      <div className="one-grid-2">
        <div className="one-field">
          <label htmlFor="collegeName">College name<Req /></label>
          <input id="collegeName" name="collegeName" className="one-input" required defaultValue={v.collegeName} aria-invalid={!!e.collegeName} />
          {e.collegeName && <div className="one-error">{e.collegeName}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="website">College website<Opt /></label>
          <input id="website" name="website" className="one-input" placeholder="https://" defaultValue={v.website} aria-invalid={!!e.website} />
          {e.website && <div className="one-error">{e.website}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="seats">Seats bought<Req /></label>
          <input id="seats" name="seats" className="one-input" required inputMode="numeric" defaultValue={v.seats} aria-invalid={!!e.seats} aria-describedby="seats-h" />
          <div id="seats-h" className={e.seats ? "one-error" : "one-help"}>{e.seats ?? `${seatsUsed} in use.`}</div>
        </div>
        <div className="one-field">
          <label htmlFor="startsOn">Chapter start date<Req /></label>
          <DatePicker id="startsOn" name="startsOn" required defaultValue={v.startsOn} invalid={!!e.startsOn} describedBy="startsOn-h" />
          <div id="startsOn-h" className={e.startsOn ? "one-error" : "one-help"}>{e.startsOn ?? "Changing it moves the end date too (52 weeks)."}</div>
        </div>
      </div>
      <div className="one-grid-2" style={{ marginTop: 16 }}>
        <div className="one-field">
          <label htmlFor="adminName">College admin name<Req /></label>
          <input id="adminName" name="adminName" className="one-input" required defaultValue={v.adminName} aria-invalid={!!e.adminName} />
          {e.adminName && <div className="one-error">{e.adminName}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="adminEmail">College admin email</label>
          <input id="adminEmail" name="adminEmail" type="email" className="one-input" defaultValue={adminEmail} aria-invalid={!!e.adminEmail} aria-describedby="adminEmail-h" />
          <div id="adminEmail-h" className={e.adminEmail ? "one-error" : "one-help"}>{e.adminEmail ?? "It is the sign-in name. Changing it changes how the college admin signs in. To change the password use Reset college admin password."}</div>
        </div>
      </div>
      <div className="one-field" style={{ marginTop: 16 }}>
        <label htmlFor="extraEmail">Additional email for communication<Opt /></label>
        <input id="extraEmail" name="extraEmail" type="email" className="one-input" defaultValue={v.extraEmail} aria-invalid={!!e.extraEmail} />
        {e.extraEmail && <div className="one-error">{e.extraEmail}</div>}
      </div>
      <div className="one-field" style={{ marginTop: 16 }}>
        <label htmlFor="paymentRef">Payment reference (offline)<Req /></label>
        <input id="paymentRef" name="paymentRef" className="one-input" required defaultValue={v.paymentRef} aria-invalid={!!e.paymentRef} />
        {e.paymentRef && <div className="one-error">{e.paymentRef}</div>}
      </div>
      <div className="one-field" style={{ marginTop: 16 }}>
        <label><input type="checkbox" name="complimentary" defaultChecked={v.complimentary === "on"} /> Complimentary</label>
        <div className="one-help">DOS Club gives this term at no cost.</div>
      </div>
      <div className="one-actions">
        <button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
        <Link className="one-btn one-btn-ghost" href={`/chapters/${id}`}>Cancel</Link>
      </div>
    </form>
  );
}
