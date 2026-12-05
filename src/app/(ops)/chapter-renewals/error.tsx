"use client";

export default function RenewalsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="cr-card cr-state" role="alert">
      <div className="cr-eyebrow">Could not load</div>
      <div className="cr-state-title cr-bad">We could not load renewals</div>
      <div className="cr-sub">Nothing was changed. Try again.</div>
      <div className="cr-state-btn"><button className="one-btn cr-btn" type="button" onClick={reset}>Try again</button></div>
    </div>
  );
}
