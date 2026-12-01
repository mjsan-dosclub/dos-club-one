"use client";

export default function SignInError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="one-shell">
      <div className="one-center">
        <div className="one-card one-card-narrow" role="alert">
          <span className="one-badge one-badge-danger">Something went wrong</span>
          <h3>We could not load this page</h3>
          <p>Please try again. If it keeps happening, contact info@descienceosclub.com.</p>
          <div className="one-actions">
            <button className="one-btn" type="button" onClick={reset}>Try again</button>
          </div>
        </div>
      </div>
    </div>
  );
}
