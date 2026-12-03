"use client";
import { useState } from "react";

/** A round speaker picture for the list; the first letter when there is no picture or it cannot load. */
export function SpeakerPhoto({ src, name }: { src: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className="dt-avatar" aria-hidden="true">{(name.trim()[0] ?? "?").toUpperCase()}</span>;
  // A plain tag: the pictures live on our storage or the OSF server and a failed load must fall back to the letter.
  return <img className="spk-photo" src={src} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}
