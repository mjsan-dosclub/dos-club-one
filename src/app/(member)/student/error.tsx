"use client";

// Skills error state (CLAUDE.md: every page has one). Shown when the student's record cannot be opened, for example a missing mobile or college,
// or a mobile number already used by another student. The cause is not shown to the student; the college admin can check it.
export default function SkillsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="one-card cs-state" role="alert">
      <div className="one-eyebrow">Could not load</div>
      <div style={{ color: "var(--one-red)" }}>We could not open your Skills page</div>
      <p>Nothing was changed. Try again, or ask your college admin to check your details.</p>
      <div className="cs-state-btn"><button className="one-btn" type="button" onClick={reset}>Try again</button></div>
    </div>
  );
}
