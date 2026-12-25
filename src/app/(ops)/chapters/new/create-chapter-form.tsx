"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { DatePicker } from "@/components/admin/date-picker";
import { createChapterAction, type CreateChapterState } from "./actions";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;
const Opt = () => <span className="one-muted" style={{ fontWeight: 400 }}> optional</span>;

export function CreateChapterForm() {
  const [state, action, pending] = useActionState<CreateChapterState, FormData>(createChapterAction, {});
  const [copied, setCopied] = useState(false);
  const e = state.errors ?? {};
  const v = state.values ?? {};

  if (state.created) {
    const c = state.created;
    const text = `Username: ${c.adminEmail}\nOne-time password: ${c.oneTimePassword}`;
    return (
      <div className="one-card" style={{ maxWidth: 760 }} role="status">
        <span className="one-badge one-badge-ok">Chapter created</span>
        <h3>{c.chapterName}</h3>
        <p>
          Send these sign-in details to {c.adminName} yourself, by email. The password is shown only now and is not stored in readable form. {c.adminName} must choose a new password and set up two-step verification at first sign-in.
        </p>
        <div className="one-device one-mono" style={{ marginTop: 14, lineHeight: 1.7 }}>
          <div>Username: {c.adminEmail}</div>
          <div>One-time password: {c.oneTimePassword}</div>
        </div>
        <div className="one-actions">
          <button className="one-btn" type="button" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); }}>{copied ? "Copied" : "Copy details"}</button>
          <Link className="one-btn one-btn-ghost" href="/chapters">Back to Chapters</Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="one-card" style={{ maxWidth: 760, padding: 28 }} noValidate>
      {e.form && <div role="alert" className="one-error" style={{ marginBottom: 12 }}>{e.form}</div>}
      <div className="one-grid-2">
        <div className="one-field">
          <label htmlFor="collegeName">College name<Req /></label>
          <input id="collegeName" name="collegeName" className="one-input" required placeholder="e.g. Sample College of Engineering" defaultValue={v.collegeName ?? ""} aria-invalid={!!e.collegeName} aria-describedby="collegeName-h" />
          {e.collegeName && <div id="collegeName-h" className="one-error">{e.collegeName}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="website">College website<Opt /></label>
          <input id="website" name="website" className="one-input" placeholder="https://" defaultValue={v.website ?? ""} aria-invalid={!!e.website} aria-describedby="website-h" />
          <div id="website-h" className={e.website ? "one-error" : "one-help"}>{e.website ?? "Shown on the chapter record. Not used to decide who can join."}</div>
        </div>
        <div className="one-field">
          <label htmlFor="seats">Seats bought<Req /></label>
          <input id="seats" name="seats" className="one-input" required inputMode="numeric" placeholder="e.g. 75" defaultValue={v.seats ?? ""} aria-invalid={!!e.seats} aria-describedby="seats-h" />
          <div id="seats-h" className={e.seats ? "one-error" : "one-help"}>{e.seats ?? "Counted from the offline payment."}</div>
        </div>
        <div className="one-field">
          <label htmlFor="startsOn">Chapter start date<Req /></label>
          <DatePicker id="startsOn" name="startsOn" required defaultValue={v.startsOn ?? ""} invalid={!!e.startsOn} describedBy="startsOn-h" />
          <div id="startsOn-h" className={e.startsOn ? "one-error" : "one-help"}>{e.startsOn ?? "The 52 weeks run from here."}</div>
        </div>
      </div>
      <div className="one-grid-2" style={{ marginTop: 16 }}>
        <div className="one-field">
          <label htmlFor="adminName">College admin name<Req /></label>
          <input id="adminName" name="adminName" className="one-input" required autoComplete="off" defaultValue={v.adminName ?? ""} aria-invalid={!!e.adminName} aria-describedby="adminName-h" />
          {e.adminName && <div id="adminName-h" className="one-error">{e.adminName}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="adminEmail">College admin email<Req /></label>
          <input id="adminEmail" name="adminEmail" type="email" className="one-input" required autoComplete="off" defaultValue={v.adminEmail ?? ""} aria-invalid={!!e.adminEmail} aria-describedby="adminEmail-h" />
          <div id="adminEmail-h" className={e.adminEmail ? "one-error" : "one-help"}>{e.adminEmail ?? "They sign in with this email and must set up two-step verification."}</div>
        </div>
      </div>
      <div className="one-field" style={{ marginTop: 16 }}>
        <label htmlFor="extraEmail">Additional email for communication<Opt /></label>
        <input id="extraEmail" name="extraEmail" type="email" className="one-input" placeholder="e.g. principal or training office" defaultValue={v.extraEmail ?? ""} aria-invalid={!!e.extraEmail} aria-describedby="extraEmail-h" />
        <div id="extraEmail-h" className={e.extraEmail ? "one-error" : "one-help"}>{e.extraEmail ?? "Receives chapter notices and renewal reminders. Cannot sign in."}</div>
      </div>
      <div className="one-field" style={{ marginTop: 16 }}>
        <label htmlFor="paymentRef">Payment reference (offline)<Req /></label>
        <input id="paymentRef" name="paymentRef" className="one-input" required placeholder="Cheque, transfer or invoice number" defaultValue={v.paymentRef ?? ""} aria-invalid={!!e.paymentRef} aria-describedby="paymentRef-h" />
        {e.paymentRef && <div id="paymentRef-h" className="one-error">{e.paymentRef}</div>}
      </div>
      <div className="one-field" style={{ marginTop: 16 }}>
        <label><input type="checkbox" name="complimentary" defaultChecked={v.complimentary === "on"} /> Complimentary</label>
        <div className="one-help">DOS Club gives this term at no cost.</div>
      </div>
      <div className="one-notice" style={{ marginTop: 16 }}>
        <div className="one-notice-icon" aria-hidden="true">i</div>
        <div>
          <b>Term end is automatic</b>
          <span>Start date plus 52 weeks. A replacement student or extra seats follow this end date.</span>
        </div>
      </div>
      <div className="one-actions">
        <button className="one-btn" type="submit" disabled={pending}>{pending ? "Creating…" : "Create chapter"}</button>
        <Link className="one-btn one-btn-ghost" href="/chapters">Cancel</Link>
      </div>
    </form>
  );
}
