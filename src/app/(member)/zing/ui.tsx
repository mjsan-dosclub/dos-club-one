import Link from "next/link";
import type { HackCard } from "@/server/zing";
import { SaveButton } from "./save-button";

export const dayText = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const FORMAT_PILL = "one-badge one-badge-muted";
const REG_PILL = (s: string) => (s === "OPEN" ? "one-badge one-badge-ok" : "one-badge one-badge-info");

/** Hackathon card of board 69: banner, title and organizer, pills, why it fits, View and plan and the bookmark. */
export function HackTile({ c, index = 0, showReasons = true }: { c: HackCard; index?: number; showReasons?: boolean }) {
  const tone = index % 3 === 1 ? " zing-banner-2" : index % 3 === 2 ? " zing-banner-3" : "";
  return (
    <article className="one-card zing-tile">
      <div className={`zing-banner${tone}`}>{c.bannerUrl ? <img src={c.bannerUrl} alt="" /> : null}</div>
      <div className="zing-tile-head"><div><div className="zing-tile-title">{c.title}</div><div className="zing-tile-org">{c.organizer}</div></div></div>
      <div className="zing-chips"><span className={FORMAT_PILL}>{c.formatLabel}</span><span className={REG_PILL(c.regStatus)}>{c.regLabel}</span>{c.beginner && <span className="one-badge one-badge-info">Beginner-friendly</span>}</div>
      {showReasons && c.reasons.length > 0 && (<><div className="one-eyebrow">Why it fits you</div><div className="zing-spacer-4" /><div className="zing-why">{c.reasons.map((r) => <div key={r}><span>✓</span><span>{r}</span></div>)}</div></>)}
      <div className="zing-tile-foot"><Link className="one-btn" href={`/zing/plan/${c.id}`}>View and plan</Link><SaveButton id={c.id} saved={c.saved} /></div>
    </article>
  );
}
