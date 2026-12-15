import { notFound } from "next/navigation";
import { requireMember } from "@/server/member-auth";
import { fridayProgressEnabled, getFridayProgress, type WeekState } from "@/server/friday-progress";
import { syncBadges, type ShelfBadge } from "@/server/badges";
import { BadgeIcon } from "@/components/badge-icon";

export const metadata = { title: { absolute: "My progress · DOS Club One" } };

// Student "My progress" (canvas board 1 of the enhancement screens, DC-253). Numbers come from the 52 Fridays read model (DC-254).
// Badges card: derived badges are written or revoked here (idempotent). Not found while ONE_FF_FRIDAYS is off.
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const stateLabel: Record<WeekState, string> = { qualified: "qualified", attended: "attended, not qualified", missed: "missed", upcoming: "upcoming" };

const GROUPS = [["learning", "Learning badges"], ["capability", "Capability badges"], ["community", "Community badges"]] as const;
function note(b: ShelfBadge) {
  const how = b.earned ? `Earned · ${b.how}` : null;
  if (b.earned) return how;
  if (b.progress?.hint) return b.progress.hint;
  if (!b.progress) return b.how;
  const unit = b.key === "hackathon-participant" ? "hackathon added" : b.key === "friday-streak-7" ? "in a row" : b.key === "curious-mind" ? "topic areas" : "qualified";
  return `${b.progress.have} of ${b.progress.need} ${unit}`;
}

export default async function ProgressPage() {
  if (!fridayProgressEnabled()) notFound();
  const me = await requireMember();
  const p = await getFridayProgress(me.memberId);
  const badges = await syncBadges(me.memberId, p);
  const { stats, xp } = p;
  const count = (s: WeekState) => p.weeks.filter((w) => w.state === s).length;
  const asOf = new Date(p.asOf).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).replace(/\b(am|pm)\b/, (m) => m.toUpperCase());
  const nothingHeld = stats.held === 0;
  const nextTier = badges.find((b) => !b.earned && b.progress && ["emerging-learner", "consistent-learner", "committed-learner", "distinguished-learner", "fridays-champion"].includes(b.key));
  return (
    <div className="fp">
      <div className="fp-head">
        <div>
          <h1 className="m-h1-lg">My progress</h1>
          <p className="fp-sub">52 Fridays with Open Source Fridays{p.chapterName ? ` · ${p.chapterName}` : ""} · your 52 weeks start {day(p.window.start)}</p>
        </div>
        <div className="fp-asof one-mono">As of {asOf} IST · Policy {p.policyVersion}</div>
      </div>

      {nothingHeld && <p className="one-card fp-empty">Your first Friday session is still to come. Your numbers appear here after it.</p>}

      <div className="fp-stats">
        <section className="one-card">
          <div className="fp-lab one-mono">LEVEL</div>
          <div className="fp-big"><span className="fp-num">{xp.level}</span><span className="fp-of">{xp.xp.toLocaleString("en-IN")} XP</span></div>
          <div className="fp-bar" aria-hidden="true"><div className="fp-fill fp-fill-green" style={{ width: `${xp.progressPct}%` }} /></div>
          <div className="fp-note">{xp.xpToNext} XP to level {xp.level + 1}</div>
        </section>
        <section className="one-card">
          <div className="fp-lab one-mono">QUALIFIED SESSIONS</div>
          <div className="fp-big"><span className="fp-num">{stats.qualified}</span><span className="fp-of">of {stats.held} held</span></div>
          <div className="fp-bar" aria-hidden="true"><div className="fp-fill" style={{ width: `${stats.qualifiedPct ?? 0}%` }} /></div>
          <div className="fp-note">Attended {stats.attended} · Certificates {p.certificatesIssued}</div>
        </section>
        <section className="one-card">
          <div className="fp-lab one-mono">FRIDAY STREAK</div>
          <div className="fp-big"><span className="fp-num">{stats.currentStreak}</span><span className="fp-of">{stats.currentStreak === 1 ? "week in a row" : "weeks in a row"}</span></div>
          <div className="fp-note fp-note-lo">Longest so far: {stats.longestStreak} {stats.longestStreak === 1 ? "week" : "weeks"}</div>
          <div className="fp-note fp-note-lo2">Missing a week never removes XP</div>
        </section>
        <section className="one-card">
          <div className="fp-lab one-mono">ENGAGEMENT</div>
          <div className="fp-big"><span className="fp-num">{stats.engagement.score === null ? "–" : Math.round(stats.engagement.score)}</span><span className="fp-of">{stats.engagement.score === null ? "no sessions held yet" : "out of 100"}</span></div>
          <div className="fp-bar" aria-hidden="true"><div className="fp-fill" style={{ width: `${stats.engagement.score ?? 0}%` }} /></div>
          <div className="fp-note">{stats.engagement.provisional ? `Provisional: ${stats.engagement.sessions} held so far` : `Last ${stats.engagement.sessions || 12} held Fridays`}</div>
        </section>
      </div>

      <section className="one-card fp-fridays">
        <div className="fp-fh">
          <h2>Your 52 Fridays</h2>
          <div className="fp-fm">{stats.held} held so far · {p.window.weeks - stats.held} to come · {stats.qualified} of {p.window.weeks} qualified{stats.qualified ? ` (${((100 * stats.qualified) / p.window.weeks).toFixed(1)}%)` : ""}</div>
        </div>
        <div className="fp-weeks" role="img" aria-label={`52 Friday sessions: ${count("qualified")} qualified, ${count("attended")} attended not qualified, ${count("missed")} missed, ${count("upcoming")} upcoming`}>
          {p.weeks.map((w, i) => <div key={i} className={`fp-w fp-w-${w.state}`} title={`Friday ${i + 1}: ${stateLabel[w.state]}`} />)}
        </div>
        <div className="fp-legend">
          <span><i className="fp-w fp-w-qualified" />Qualified (certificate earned)</span>
          <span><i className="fp-w fp-w-attended" />Attended, not qualified</span>
          <span><i className="fp-w fp-w-missed" />Missed</span>
          <span><i className="fp-w fp-w-upcoming" />Upcoming</span>
        </div>
      </section>

      <section className="one-card fpb">
        <div className="fpb-head"><h2>Badges</h2><span>{badges.filter((b) => b.earned).length} earned · faded badges are still to earn</span></div>
        {GROUPS.map(([g, title]) => (
          <div key={g}>
            <h3>{title}</h3>
            <div className="fpb-row">
              {badges.filter((b) => b.group === g).map((b) => (
                <div key={b.key} className={`fpb-t${b.earned ? "" : " fpb-t-off"}`}>
                  <BadgeIcon badge={b} />
                  <div className="fpb-n">{b.name}</div>
                  <div className="fpb-x">{note(b)}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {nextTier && <div className="fpb-next"><strong>Next:</strong> {nextTier.progress!.need - nextTier.progress!.have} more qualified {nextTier.progress!.need - nextTier.progress!.have === 1 ? "session earns" : "sessions earn"} {nextTier.name}. A qualified session is one where you earned the certificate (40 minutes or more). XP, streaks and badges show steady taking part; they are not a measure of how good your skills are.</div>}
      </section>
    </div>
  );
}
