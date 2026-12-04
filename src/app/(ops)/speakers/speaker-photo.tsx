"use client";
import { useState } from "react";

/** A round speaker picture for the list; the first letter when there is no picture or it cannot load. */
export function SpeakerPhoto({ src, name }: { src: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className="sp-photo" aria-hidden="true">{name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?"}</span>;
  // A plain tag: the pictures live on our storage or the OSF server and a failed load must fall back to the letter.
  return <img className="sp-photo" src={src} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}
