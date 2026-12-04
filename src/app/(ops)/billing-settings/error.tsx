"use client";

export default function BillingError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="bs-card bs-state" role="alert">
      <div className="bs-eyebrow">Could not load</div>
      <div className="bs-state-title bs-bad">We could not load billing settings</div>
      <div className="bs-sub">Nothing was changed. Try again.</div>
      <div className="bs-state-btn"><button className="one-btn bs-btn" type="button" onClick={reset}>Try again</button></div>
    </div>
  );
}
