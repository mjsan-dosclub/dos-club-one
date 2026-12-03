"use client";
export default function PassportError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="one-card pp-state pp-bad" role="alert">
      <div className="one-eyebrow">Could not load</div>
      <h3>We could not load your passport</h3>
      <p>Nothing was changed. Try again.</p>
      <div className="pp-more"><button type="button" className="one-btn" onClick={reset}>Try again</button></div>
    </div>
  );
}
