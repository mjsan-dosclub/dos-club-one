"use client";

// My progress error state (CLAUDE.md: every page has one).
export default function ProgressError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="one-card cs-state" role="alert">
      <div className="one-eyebrow">Could not load</div>
      <div style={{ color: "var(--one-red)" }}>We could not open your progress</div>
      <p>Nothing was changed. Try again in a moment.</p>
      <div className="cs-state-btn"><button className="one-btn" type="button" onClick={reset}>Try again</button></div>
    </div>
  );
}
