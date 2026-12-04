"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DEGREE_LEVELS } from "@/lib/validation/renewal";
import { continueToPaymentAction, renewalStatusAction, sendIdCardAction, withdrawClaimAction, type ClaimState } from "./actions";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const long = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const rs = (n: number) => `Rs ${Number.isInteger(n) ? n : n.toFixed(2)}`;
const TIER_LABEL = { STUDYING: "studying", UNDER_1Y: "passed out under 1 year", OVER_1Y: "passed out over 1 year", MASTERS: "master's" } as const;

type View = {
  joinedOn: string; due: string; newLastDay: string; lastDay: string; passOutYear: number; yearOfStudy: string | null; yearOptions: string[];
  claim: { status: "UNDER_REVIEW" | "APPROVED" | "NOT_APPROVED"; degreeLevel: string; fileName: string; submittedAt: string; reason: string | null } | null;
  quote: { tier: keyof typeof TIER_LABEL; price: number; gatewayCharge: number; total: number }; canPay: boolean;
};
type Wait = { id: string; status: "CONFIRMING" | "PAID" | "NOT_PAID" | "CANCELLED"; renewedUntil: string | null };

// Board 94: the details and the price; board 95: what happens after the payment tab (waiting, renewed, not paid, cancelled).
export function RenewClient({ view }: { view: View }) {
  const router = useRouter();
  const [year, setYear] = useState(view.yearOptions.includes(view.yearOfStudy ?? "") ? view.yearOfStudy! : (view.yearOptions[0] ?? ""));
  const [masters, setMasters] = useState(!!view.claim);
  const [level, setLevel] = useState<string>(view.claim?.degreeLevel ?? DEGREE_LEVELS[0]);
  const [claimState, sendCard, sending] = useActionState<ClaimState, FormData>(sendIdCardAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [wait, setWait] = useState<Wait | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The payment tab is open: ask the server every few seconds until the payment site has reported (DC-193), then refresh by itself.
  useEffect(() => {
    if (!wait || wait.status !== "CONFIRMING") return;
    const t = setInterval(async () => {
      const r = await renewalStatusAction(wait.id);
      if (r.status && r.status !== "CONFIRMING") { setWait({ id: wait.id, status: r.status as Wait["status"], renewedUntil: r.renewedUntil ?? null }); if (r.status === "PAID") router.refresh(); }
    }, 4000);
    return () => clearInterval(t);
  }, [wait, router]);

  async function pay() {
    setError(null);
    setBusy(true);
    const tab = window.open("about:blank", "_blank"); // opened on the click so the browser allows it
    const r = await continueToPaymentAction(year);
    setBusy(false);
    if (!r.url || !r.id) { tab?.close(); setError(r.error ?? "We could not start the payment. Nothing was charged."); return; }
    if (tab) tab.location.href = r.url; else window.open(r.url, "_blank");
    setWait({ id: r.id, status: "CONFIRMING", renewedUntil: null });
  }
  async function check() {
    if (!wait) return;
    const r = await renewalStatusAction(wait.id);
    if (r.status) { setWait({ id: wait.id, status: r.status as Wait["status"], renewedUntil: r.renewedUntil ?? null }); if (r.status === "PAID") router.refresh(); }
  }

  if (wait && wait.status !== "CONFIRMING") {
    return (
      <div className="rn-state rn-state-first" role="status">
        {wait.status === "PAID" ? (<>
          <div className="one-eyebrow">Renewed</div>
          <div className="rn-state-title rn-ok">You are renewed until {long(wait.renewedUntil ?? view.newLastDay)}</div>
          <div className="rn-state-text">Your certificates, Skills and Passport carry on. A receipt is in your email.</div>
          <div className="rn-state-btns"><a className="one-btn rn-btn" href="/home">Go to Home</a><a className="one-btn one-btn-ghost rn-btn" href="/passport">View my passport</a></div>
        </>) : wait.status === "NOT_PAID" ? (<>
          <div className="one-eyebrow">Not paid</div>
          <div className="rn-state-title rn-bad">Your payment did not go through</div>
          <div className="rn-state-text">You have not been charged, or the bank will return it. Your access is unchanged.</div>
          <div className="rn-state-btns"><button className="one-btn rn-btn" type="button" onClick={() => setWait(null)}>Try again</button></div>
        </>) : (<>
          <div className="one-eyebrow">Cancelled</div>
          <div className="rn-state-title">You cancelled the payment</div>
          <div className="rn-state-text">Nothing was charged. You can renew any time before {long(view.due)}.</div>
          <div className="rn-state-btns"><button className="one-btn rn-btn" type="button" onClick={() => setWait(null)}>Back to renewal</button></div>
        </>)}
      </div>
    );
  }
  if (wait) {
    return (
      <div className="rn-state rn-state-first" role="status">
        <div className="one-eyebrow">Confirming</div>
        <div className="rn-state-title">We are confirming your payment</div>
        <div className="rn-state-text">This usually takes a minute. You can leave this page. We will email you when it is done. When the payment page says it is done, close that tab; this page updates by itself.</div>
        <div className="rn-state-btns"><button className="one-btn one-btn-ghost rn-btn" type="button" onClick={check}>Check again</button></div>
      </div>
    );
  }

  const c = view.claim;
  const q = view.quote;
  return (
    <div className="rn-grid" id="renew-form">
      <div className="rn-card">
        <div className="rn-title">Your details for renewal</div>
        <div className="rn-gap12" />
        <div className="rn-field">
          <label className="rn-label" htmlFor="rn-year">Year of study <span className="rn-req">*</span></label>
          <select id="rn-year" className="rn-input" value={year} onChange={(e) => setYear(e.target.value)}>
            {view.yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <div className="rn-help">You can pick {view.yearOptions.join(", ").replace(/, ([^,]*)$/, " or $1")}. 1st year is not offered because you joined in {view.joinedOn.slice(0, 4)}.</div>
        </div>
        <div className="rn-field">
          <label className="rn-label" htmlFor="rn-pass">Passing-out year <span className="rn-req">*</span></label>
          <input id="rn-pass" className="rn-input rn-locked" value={view.passOutYear} readOnly aria-readonly="true" />
          <div className="rn-help">From your profile. It is locked at renewal so the price cannot be changed by mistake. Write to DOS Club if it is wrong.</div>
        </div>
        <label className="rn-check">
          <input type="checkbox" checked={masters} onChange={(e) => { setMasters(e.target.checked); if (!e.target.checked && c) void withdrawClaimAction(); }} />
          <span>I am studying for a master&apos;s or another degree</span>
        </label>
        {masters && (
          <form ref={formRef} action={sendCard}>
            <div className="rn-field">
              <label className="rn-label" htmlFor="rn-level">Degree level <span className="rn-req">*</span></label>
              <select id="rn-level" name="degreeLevel" className="rn-input" value={level} onChange={(e) => setLevel(e.target.value)} disabled={c?.status === "APPROVED"}>
                {DEGREE_LEVELS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="rn-field rn-field-tight">
              <div className="rn-label">Student ID card <span className="rn-req">*</span></div>
              <div className="rn-drop">
                <div>
                  <div className="rn-drop-name">{c ? c.fileName : "No file chosen"}</div>
                  <div className="rn-drop-sub">JPG only, up to 2 MB</div>
                </div>
                <button type="button" className="one-btn one-btn-ghost rn-btn" disabled={sending || c?.status === "APPROVED"} onClick={() => fileRef.current?.click()}>{c ? "Replace" : "Choose file"}</button>
                <input ref={fileRef} name="idCard" type="file" accept=".jpg,.jpeg,image/jpeg" hidden onChange={() => formRef.current?.requestSubmit()} />
              </div>
              <div className="rn-help">Only DOS Club staff see it. It is used to check your claim.</div>
              {claimState.error && <div role="alert" className="one-error">{claimState.error}</div>}
            </div>
          </form>
        )}
        <div className="rn-gap6" />
        <div className="one-notice"><div className="one-notice-icon" aria-hidden="true">i</div><div><b>Master&apos;s students pay Rs {q.tier === "MASTERS" ? q.price : 1000} after approval</b><span>DOS Club checks your ID card first. You can pay once it is approved. No refunds after payment.</span></div></div>
        {c && (
          <div className="rn-review" role="status">
            <div className="one-eyebrow">{c.status === "UNDER_REVIEW" ? "Under review" : c.status === "APPROVED" ? "Approved" : "Not approved"}</div>
            <div className="rn-review-title">{c.status === "UNDER_REVIEW" ? "We are checking your ID card" : c.status === "APPROVED" ? "Your ID card is approved" : "We could not approve your ID card"}</div>
            <div className="rn-review-text">{c.status === "UNDER_REVIEW" ? `Sent on ${long(c.submittedAt)}. You can pay once it is approved. We will email you.` : c.status === "APPROVED" ? `You can pay ${rs(q.price)} for 52 weeks. The gateway charge is added on the payment page.` : `Reason: ${c.reason ?? "not given"}. Send a clearer one.`}</div>
          </div>
        )}
      </div>
      <div className="rn-card">
        <div className="one-eyebrow">Membership</div>
        <div className="rn-plan">DOS Club individual, 52 weeks</div>
        <Row k="Member since" v={long(view.joinedOn)} />
        <Row k="Renewal due" v={long(view.due)} />
        <Row k="New term" v={`${long(view.due)} to ${long(view.newLastDay)}`} />
        <Row k={`Membership price, ${TIER_LABEL[q.tier]}`} v={rs(q.price)} />
        <Row k="Payment gateway charge" v={`${Number((q.gatewayCharge / q.price * 100).toFixed(2))}% of the price, added on the payment page`} />
        <div className="rn-total"><span>Price, without GST</span><span className="rn-total-n">{rs(q.price)}</span></div>
        <div className="rn-pay"><button type="button" className="one-btn rn-btn" disabled={!view.canPay || busy} onClick={pay}>{busy ? "Opening…" : "Continue to payment"}</button></div>
        {error && <div role="alert" className="one-error">{error}</div>}
        <div className="rn-note">{view.canPay ? "The total with the gateway charge is shown before you pay. You pay on the Open Source Friday website, then come back here." : "Available after your ID card is approved. The total with the gateway charge is shown before you pay. You pay on the Open Source Friday website, then come back here."}</div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="rn-row"><span className="rn-row-k">{k}</span><span className="rn-row-v">{v}</span></div>;
}
