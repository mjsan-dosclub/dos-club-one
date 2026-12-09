import type { BadgeDef } from "@/lib/badges";

// Badge icons from the owner's badge sheet (DC-256): learning = shield with a star, capability = rounded square, community = circle,
// each with its own line icon. Colours come from the --badge-* tokens through the .bh-<hue> class.
const STAR = "40,29 43.3,36.3 51.3,37.2 45.3,42.6 47,50.5 40,46.5 33,50.5 34.7,42.6 28.7,37.2 36.7,36.3";
const GLYPH: Record<string, React.ReactNode> = {
  "problem-solver": <path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14" />,
  builder: <path d="M14 4l6 6-3 3-6-6zM12.5 11.5L4 20" />,
  "open-source-contributor": <><circle cx="6" cy="5" r="2.2" /><circle cx="18" cy="19" r="2.2" /><path d="M6 7.2v9.6M18 16.8V10a3 3 0 0 0-3-3h-3M14 4l-2 3 2 3" /></>,
  "hackathon-winner": <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M9 20h6M10 17h4" />,
  "hackathon-participant": <><circle cx="12" cy="9" r="5" /><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5" /></>,
  "team-builder": <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20a6 6 0 0 1 12 0M15 14.5a5 5 0 0 1 6 5" /></>,
  "peer-mentor": <path d="M2 11l4-4 4 1.5 3-1.5 4 2 5 3M6 7L3 10M17 10l-4.5 5a1.8 1.8 0 0 1-2.6-2.4M10 13l2.5 3a1.8 1.8 0 0 0 2.5 0M13 17l1.5 1.5a1.6 1.6 0 0 0 2.3 0L20 15" />,
  "chapter-ambassador": <path d="M6 21V4M6 5h12l-2.5 4 2.5 4H6" />,
  "lead-ambassador": <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
};

export function BadgeIcon({ badge }: { badge: Pick<BadgeDef, "key" | "group" | "hue"> }) {
  if (badge.group === "learning") {
    return (
      <svg className={`bi bh-${badge.hue}`} width="64" height="68" viewBox="0 0 80 84" aria-hidden="true">
        <path className="bi-t" d="M40 3 L74 21 V59 L40 80 L6 59 V21 Z" /><circle className="bi-c" cx="40" cy="40" r="19" /><polygon points={STAR} fill="var(--surface)" />
      </svg>
    );
  }
  return (
    <span className={`bi-box bi-${badge.group} bh-${badge.hue}`} aria-hidden="true">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="bi-s">{GLYPH[badge.key]}</svg>
    </span>
  );
}
