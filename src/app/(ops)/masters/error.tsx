"use client";
export default function MastersError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="one-card ms-state" role="alert"><div className="one-eyebrow">Could not load</div><h3 style={{ color: "var(--one-red)" }}>We could not load this master</h3><p>Nothing was changed. Try again.</p><div style={{ marginTop: 12 }}><button type="button" className="one-btn" onClick={reset}>Try again</button></div></div>
  );
}
