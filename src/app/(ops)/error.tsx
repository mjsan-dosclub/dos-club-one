"use client";

export default function OpsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="one-card" role="alert" style={{ maxWidth: 520 }}>
      <span className="one-badge one-badge-danger">Something went wrong</span>
      <h3>We could not load this page</h3>
      <p>Please try again.</p>
      <div className="one-actions">
        <button className="one-btn" type="button" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}
