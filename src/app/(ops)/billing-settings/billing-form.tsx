"use client";
import { useActionState, useState } from "react";
import type { BillingSettings } from "@/server/billing-settings";
import { saveBillingAction, type BillingState } from "./actions";

const money = (n: number) => (n >= 10000 ? n.toLocaleString("en-IN") : String(n));
const TIERS: [keyof BillingSettings, string, string][] = [
  ["studyingPrice", "Studying", "College student joining on the website, or through a college chapter"],
  ["passedUnderOnePrice", "Passed out, under 1 year", "Student member, or new student who is not a member and passed out less than a year ago"],
  ["passedOverOnePrice", "Passed out, over 1 year", "Student renewal, new student, or college chapter member who passed out more than a year ago"],
  ["corporatePrice", "Corporate company", "Company payment only. No login or access"],
];

/** Board 101: rate card, gateway charge, GST, receipt details. The Save changes button in the page head belongs to this form (id bs-form). */
export function BillingForm({ initial }: { initial: BillingSettings }) {
  const [state, run] = useActionState<BillingState, FormData>(saveBillingAction, {});
  const [gst, setGst] = useState(initial.gstEnabled);
  const [gate, setGate] = useState(initial.gatewayEnabled);
  const f = (id: string, label: string, name: string, value: string | null, o: { req?: boolean; hint?: string; placeholder?: string; readOnly?: boolean; type?: string } = {}) => (
    <div className="bs-field">
      <label className="bs-label" htmlFor={id}>{label}{o.req && <span className="bs-req"> *</span>}</label>
      <input id={id} name={name} className="bs-input" defaultValue={value ?? ""} placeholder={o.placeholder} readOnly={o.readOnly} tabIndex={o.readOnly ? -1 : undefined} maxLength={name === "address" ? 500 : 200} />
      {o.hint && <div className="bs-hint">{o.hint}</div>}
    </div>
  );
  return (
    <form id="bs-form" action={run} noValidate key={initial.updatedAt.getTime()}>
      {state.saved && !state.error && (
        <div className="bs-card bs-state" role="status"><div className="bs-eyebrow">Saved</div><div className="bs-state-title">Billing settings saved</div><div className="bs-sub">New payments use them from now. The change is in the audit log.</div></div>
      )}
      {state.error && (
        <div className="bs-card bs-state" role="alert"><div className="bs-eyebrow">Needs a fix</div><div className="bs-state-title bs-bad">{state.error}</div><div className="bs-sub">Fill every price and the gateway percent, then save.</div><div className="bs-state-btn"><a className="one-btn one-btn-ghost bs-btn" href="#bs-rate">Back to the form</a></div></div>
      )}
      <div className="bs-table" id="bs-rate">
        <div className="bs-title bs-pad">Rate card</div>
        <div className="bs-pad2"><div className="bs-sub">Price for 52 weeks in Rs, without GST. The payment gateway charge is added on top.</div></div>
        <div className="bs-th bs-rate"><div>Tier</div><div>Who pays it</div><div>Price (Rs)</div></div>
        {TIERS.map(([k, name, who]) => (
          <div key={k} className="bs-row bs-rate">
            <div><div className="bs-strong">{name}</div></div>
            <div><span className="bs-muted">{who}</span></div>
            <div className="bs-price"><input name={k} aria-label={`${name} price`} className="bs-input bs-pin" inputMode="numeric" defaultValue={money(initial[k] as number)} /></div>
          </div>
        ))}
        <div className="bs-foot">A saved price applies to every new registration and payment. Payments already made do not change.</div>
      </div>
      <div className="bs-gap" />
      <div className="bs-two">
        <div className="bs-card">
          <div className="bs-title">Payment gateway charge</div>
          <div className="bs-sub">The gateway fee is added to the price. The member sees the price, the charge and the total before paying.</div>
          <div className="bs-sw"><input type="checkbox" id="gw" name="gatewayEnabled" className="one-switch" checked={gate} onChange={(e) => setGate(e.target.checked)} /><label htmlFor="gw">Add the gateway charge to the price</label></div>
          <div className="bs-pct">
            <div className="bs-field">
              <label className="bs-label" htmlFor="gp">Charge added (%)<span className="bs-req"> *</span></label>
              <input id="gp" name="gatewayPercent" className="bs-input" inputMode="decimal" defaultValue={String(initial.gatewayPercent)} />
              <div className="bs-hint">Shown to the member as a separate line.</div>
            </div>
          </div>
          <div className="bs-note">No charge is added for college chapters. They pay offline.</div>
        </div>
        <div className="bs-card">
          <div className="bs-gsthead"><div className="bs-title">GST</div><span className={`one-badge ${gst ? "one-badge-ok" : "one-badge-warn"}`}>{gst ? "On" : "Off"}</span></div>
          <div className="bs-sub">GST is not charged now. Turn it on when DOS Club registers for GST.</div>
          <div className="bs-sw"><input type="checkbox" id="gst" name="gstEnabled" className="one-switch" checked={gst} onChange={(e) => setGst(e.target.checked)} /><label htmlFor="gst">Charge GST and issue a tax invoice</label></div>
          <div className={`bs-gstf${gst ? "" : " bs-dim"}`}>
            {f("gstin", "GSTIN", "gstin", initial.gstin, { placeholder: "15 characters", hint: "Needed when GST is on.", readOnly: !gst })}
            {f("gstr", "GST rate (%)", "gstRate", initial.gstRate === null ? "" : String(initial.gstRate), { placeholder: "Percent", hint: "Added on the price and the gateway charge.", readOnly: !gst })}
          </div>
          {!gst && (
            <div className="bs-info"><div className="bs-i" aria-hidden="true">i</div><div><div className="bs-info-t">While GST is off</div><div className="bs-info-d">Members get a receipt with the price and the gateway charge. When GST is on they get a tax invoice.</div></div></div>
          )}
        </div>
      </div>
      <div className="bs-gap" />
      <div className="bs-card">
        <div className="bs-title">Receipt and invoice details</div>
        <div className="bs-sub">Printed on every receipt, and on every tax invoice when GST is on.</div>
        <div className="bs-stack">
          {f("ln", "Legal name", "legalName", initial.legalName, { req: true, placeholder: "Touchmark Descience Pvt Ltd" })}
          {f("ad", "Address", "address", initial.address, { req: true, placeholder: "Registered address" })}
          {f("rg", "GSTIN printed on receipts", "receiptGstin", initial.receiptGstin, { placeholder: "15 characters", hint: "Printed on every receipt and tax invoice. Add it when DOS Club has one." })}
          {f("ce", "Contact email", "contactEmail", initial.contactEmail, { req: true, placeholder: "Where members write about a payment" })}
        </div>
      </div>
    </form>
  );
}
