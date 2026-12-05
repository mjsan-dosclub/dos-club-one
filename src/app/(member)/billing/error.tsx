"use client";

export default function BillingError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="bl-card bl-state" role="alert">
      <div className="one-eyebrow">Could not load</div>
      <div className="bl-state-title bl-bad">We could not load your billing</div>
      <div className="bl-sub">Nothing was charged. Try again.</div>
      <div className="bl-btns"><button className="one-btn bl-btn" type="button" onClick={reset}>Try again</button></div>
    </div>
  );
}
