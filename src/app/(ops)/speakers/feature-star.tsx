"use client";
import { useState, useTransition } from "react";
import { featureSpeakerAction } from "./actions";

/** The star beside a speaker's name (as on the OSF Speakers admin): gold when featured, grey outline when not. Featured speakers are shown, in random order, on the home page. */
export function FeatureStar({ id, name, featured }: { id: number; name: string; featured: boolean }) {
  const [on, setOn] = useState(featured);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button" className={`spk-star${on ? " spk-star-on" : ""}`} aria-pressed={on} disabled={pending}
        aria-label={`${on ? "Remove" : "Mark"} ${name} as featured`} title={on ? "Featured on the home page" : "Mark as featured"}
        onClick={() => start(async () => { const next = !on; setOn(next); const r = await featureSpeakerAction(id, next); if (r.error) { setOn(!next); setError(r.error); } else setError(""); })}
      >
        <svg width={on ? 16 : 18} height={on ? 16 : 18} viewBox="0 0 24 24" aria-hidden="true" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.8l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
      </button>
      {error && <span role="alert" className="one-error">{error}</span>}
    </>
  );
}
