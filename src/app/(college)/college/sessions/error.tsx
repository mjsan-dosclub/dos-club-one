"use client";

export default function SessionsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="cs-page"><div className="one-card cs-state" role="alert">
      <div className="one-eyebrow">Could not load</div>
      <div style={{ color: "var(--one-red)" }}>We could not load your sessions</div>
      <p>Nothing was changed. Try again.</p>
      <div className="cs-state-btn"><button className="one-btn" type="button" onClick={reset}>Try again</button></div>
    </div></div>
  );
}
