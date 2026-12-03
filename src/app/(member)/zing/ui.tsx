import Link from "next/link";
import type { HackCard } from "@/server/zing";
import { SaveButton } from "./save-button";

export const dayText = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function HackTile({ c, showReasons = true }: { c: HackCard; showReasons?: boolean }) {
  return (
    <article className="one-card zing-tile">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <div><b>{c.title}</b><div className="one-muted">{c.organizer}</div></div>
        <SaveButton id={c.id} saved={c.saved} />
      </div>
      <div className="zing-chips"><span className="one-badge one-badge-muted">{c.formatLabel}</span><span className="one-badge">{c.regLabel}</span>{c.beginner && <span className="one-badge">Beginner-friendly</span>}</div>
      <div className="one-muted">{dayText(c.startsOn)}{c.city ? ` · ${c.city}` : ""}</div>
      {showReasons && c.reasons.length > 0 && (<><div className="one-eyebrow">Why it fits you</div><ul className="zing-why">{c.reasons.map((r) => <li key={r}>✓ {r}</li>)}</ul></>)}
      <Link className="one-btn" href={`/zing/plan/${c.id}`}>View and plan</Link>
    </article>
  );
}
