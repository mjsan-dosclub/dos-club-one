"use client";

export default function StudentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="sl-card sl-state" role="alert">
      <div className="one-eyebrow">Could not load</div>
      <div className="sl-state-t sl-bad">We could not load this student</div>
      <div className="sl-sub">Nothing was changed. Try again.</div>
      <div className="sl-state-btn"><button type="button" className="one-btn" onClick={reset}>Try again</button></div>
    </div>
  );
}
