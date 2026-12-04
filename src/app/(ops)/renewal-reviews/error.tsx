"use client";

export default function ReviewsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rv-card rv-state" role="alert">
      <div className="rv-eyebrow">Could not load</div>
      <div className="rv-state-title rv-bad">We could not load the reviews</div>
      <div className="rv-sub">Nothing was changed. Try again.</div>
      <div className="rv-state-btn"><button className="one-btn rv-btn" type="button" onClick={reset}>Try again</button></div>
    </div>
  );
}
