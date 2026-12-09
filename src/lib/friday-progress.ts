import { earnsCertificate } from "./certificate";

// The 52 Fridays numbers (owner decisions DC-251, DC-254; docs/proposals/ENHANCEMENT-PLAN.md). Pure functions, no database: the server
// builds one Opportunity per eligible Friday session and these turn them into counts, rates, streaks, engagement and level.
// Rates are exact (not rounded) and are null, never 0, when there is nothing to divide by. Round only when showing.

export const POLICY_VERSION = "friday-v1";
export const FRIDAY_XP = 50;
export const XP_PER_LEVEL = 500;
export const ONBOARDING_XP = 50; // once, for finishing Skills DNA onboarding (DC-259)
export const ONBOARDING_MIN_SKILLS = 5;
export const ENGAGEMENT_WINDOW = 12;
export const ENGAGEMENT_MIN_SESSIONS = 4;

export type Opportunity = {
  episodeId: number;
  date: string; // YYYY-MM-DD, India time
  held: boolean; // the session has finished; an upcoming one is never counted as missed
  seconds: number; // time actually in the session (overlaps merged)
  scheduledSeconds: number;
  attended: boolean; // present or partial under the existing attendance rule
  qualified: boolean; // earned the certificate
};

/** Qualified = the existing certificate rule (40 minutes or more) and the certificate has not been revoked. */
export const isQualified = (seconds: number, certificateRevoked: boolean) => earnsCertificate(seconds) && !certificateRevoked;

const ratio = (seconds: number, scheduled: number) => (scheduled > 0 ? Math.min(Math.max(seconds, 0), scheduled) / scheduled : 0);

export type FridayStats = {
  held: number; attended: number; qualified: number;
  attendancePct: number | null; qualifiedPct: number | null; avgDurationPct: number | null;
  currentStreak: number; longestStreak: number;
  engagement: { score: number | null; provisional: boolean; sessions: number };
};

export function fridayStats(all: Opportunity[]): FridayStats {
  const held = all.filter((o) => o.held).sort((a, b) => a.date.localeCompare(b.date) || a.episodeId - b.episodeId);
  const attendedList = held.filter((o) => o.attended);
  const qualified = held.filter((o) => o.qualified).length;
  let run = 0, longest = 0;
  for (const o of held) { run = o.qualified ? run + 1 : 0; longest = Math.max(longest, run); }
  const last = held.slice(-ENGAGEMENT_WINDOW);
  const n = last.length;
  const q = n ? last.filter((o) => o.qualified).length / n : 0;
  const a = n ? last.filter((o) => o.attended).length / n : 0;
  const d = n ? last.reduce((s, o) => s + (o.attended ? ratio(o.seconds, o.scheduledSeconds) : 0), 0) / n : 0;
  return {
    held: held.length, attended: attendedList.length, qualified,
    attendancePct: held.length ? (100 * attendedList.length) / held.length : null,
    qualifiedPct: held.length ? (100 * qualified) / held.length : null,
    avgDurationPct: attendedList.length ? (100 * attendedList.reduce((s, o) => s + ratio(o.seconds, o.scheduledSeconds), 0)) / attendedList.length : null,
    currentStreak: run, longestStreak: longest,
    engagement: { score: n ? 100 * (0.6 * q + 0.2 * a + 0.2 * d) : null, provisional: n > 0 && n < ENGAGEMENT_MIN_SESSIONS, sessions: n },
  };
}

export const xpFromQualified = (qualified: number, onboardingDone = false) => Math.max(0, qualified) * FRIDAY_XP + (onboardingDone ? ONBOARDING_XP : 0);
export const onboardingDone = (hasTargetRole: boolean, skillsRated: number) => hasTargetRole && skillsRated >= ONBOARDING_MIN_SKILLS;

export function levelOf(xp: number) {
  const x = Math.max(0, Math.floor(xp));
  const level = 1 + Math.floor(x / XP_PER_LEVEL);
  const nextThreshold = XP_PER_LEVEL * level;
  return { xp: x, level, nextThreshold, xpToNext: nextThreshold - x, progressPct: ((x % XP_PER_LEVEL) / XP_PER_LEVEL) * 100 };
}
