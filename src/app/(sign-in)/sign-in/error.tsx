"use client";

export default function SignInError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center" }}>
      <div role="alert" style={{ textAlign: "center" }}>
        <p>Something went wrong. Please try again.</p>
        <button className="btn btn-primary" type="button" onClick={reset}>Try again</button>
      </div>
    </main>
  );
}
