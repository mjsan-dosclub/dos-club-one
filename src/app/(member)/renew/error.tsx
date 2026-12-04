"use client";

export default function RenewError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="one-card rn-load" role="alert">
      <div className="one-eyebrow">Could not load</div>
      <div className="rn-state-title">We could not load your renewal</div>
      <p className="one-muted">Nothing was charged. Try again.</p>
      <div className="rn-state-btns"><button className="one-btn rn-btn" type="button" onClick={reset}>Try again</button></div>
    </div>
  );
}
