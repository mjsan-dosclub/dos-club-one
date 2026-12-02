"use client";
import { useState, useTransition } from "react";
import { featureSpeakerAction } from "./actions";

/** The star beside a speaker's name: featured speakers come first on the website home page. */
export function FeatureStar({ id, name, featured }: { id: number; name: string; featured: boolean }) {
  const [on, setOn] = useState(featured);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button" className="one-btn one-btn-ghost" style={{ minHeight: 28, padding: "0 8px" }} aria-pressed={on} disabled={pending}
        aria-label={`${on ? "Remove" : "Mark"} ${name} as featured`} title={on ? "Featured on the home page" : "Mark as featured"}
        onClick={() => start(async () => { const next = !on; setOn(next); const r = await featureSpeakerAction(id, next); if (r.error) { setOn(!next); setError(r.error); } else setError(""); })}
      >{on ? "★" : "☆"}</button>
      {error && <span role="alert" className="one-error">{error}</span>}
    </>
  );
}
