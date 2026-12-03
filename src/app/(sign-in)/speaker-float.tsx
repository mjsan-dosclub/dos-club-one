"use client";

import { useEffect, useRef, useState } from "react";
import type { SignInSpeaker } from "@/server/public-stats";

const initialsOf = (name: string) => name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "S";

/** A round speaker picture; falls back to initials when there is no photo or it cannot load. */
export function SpeakerFace({ s, size }: { s: SignInSpeaker; size: number }) {
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // A load that failed before this component was hydrated never fires onError, so check once on mount.
  useEffect(() => { if (img.current?.complete && img.current.naturalWidth === 0) setBroken(true); }, []);
  const px = { width: size, height: size };
  return s.photo && !broken ? (
    // A plain tag, not next/image: the photos come from the speaker library host and a failed load must fall back to initials.
    <img ref={img} className="one-face" style={px} src={s.photo} alt="" loading="eager" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
  ) : (
    <span className="one-face one-face-ini" style={{ ...px, fontSize: size * 0.33 }} aria-hidden="true">{initialsOf(s.name)}</span>
  );
}

/** Floating speaker cards and the avatar stack under them (canvas 01). Pure decoration: the cards carry no links. */
export function SpeakerFloat({ speakers }: { speakers: SignInSpeaker[] }) {
  if (speakers.length === 0) return null;
  const spots = [{ left: 0, top: 10, delay: 0 }, { left: 250, top: 70, delay: 1.2 }, { left: 30, top: 150, delay: 2.1 }];
  return (
    <>
      <div className="one-float" aria-label="Speakers from industry">
        {speakers.slice(0, 3).map((s, i) => (
          <div key={s.id} className="one-float-card" style={{ left: spots[i]!.left, top: spots[i]!.top, animationDelay: `${spots[i]!.delay}s` }}>
            <div className="one-float-face">
              <SpeakerFace s={s} size={46} />
              <span className="one-float-star" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>
              </span>
            </div>
            <div className="one-float-t"><b>{s.name}</b>{s.role && <span>{s.role}</span>}</div>
          </div>
        ))}
      </div>
      <div className="one-faces-row">
        <div className="one-faces">{speakers.map((s) => <span key={s.id} className="one-faces-i"><SpeakerFace s={s} size={40} /></span>)}</div>
        <div className="one-faces-t"><b>Speakers from industry</b><br />Starred speakers from our library</div>
      </div>
    </>
  );
}
