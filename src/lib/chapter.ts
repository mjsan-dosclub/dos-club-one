// Chapter rules (canvas 39, 40, 20; SCOPE: 52 weeks, 7-day grace). Pure logic on calendar dates written YYYY-MM-DD (India).
// The term runs 52 weeks, i.e. 364 days after the start date, so 1 Jan 2027 ends on 31 Dec 2027.

export const TERM_DAYS = 52 * 7; // last active day = start + 364 days
export const GRACE_DAYS = 7;

export type ChapterLike = { kind: "COLLEGE" | "COMMON"; startsOn: string; endsOn: string; seats: number | null };
export type ChapterStatus = { kind: "not_started" } | { kind: "active" } | { kind: "grace"; daysLeft: number } | { kind: "expired" } | { kind: "always_on" };

const DAY = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const toStr = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => toStr(toMs(d) + n * DAY);
export const termEnd = (startsOn: string) => addDays(startsOn, TERM_DAYS);

export function chapterStatus(c: ChapterLike, today: string): ChapterStatus {
  if (c.kind === "COMMON") return { kind: "always_on" };
  if (today < c.startsOn) return { kind: "not_started" };
  if (today <= c.endsOn) return { kind: "active" };
  const graceEnd = addDays(c.endsOn, GRACE_DAYS);
  if (today <= graceEnd) return { kind: "grace", daysLeft: Math.round((toMs(graceEnd) - toMs(today)) / DAY) };
  return { kind: "expired" };
}

/** A student in a college chapter ends with the chapter (a replacement does not extend it); a common-chapter member gets 52 weeks from joining. */
export function memberTermEnd(c: ChapterLike, joinedOn: string): string {
  return c.kind === "COMMON" ? termEnd(joinedOn) : c.endsOn;
}

export type EnrolCheck = { ok: true; freeSeats: number | null } | { ok: false; reason: "no_free_seat" | "chapter_ended" };

/** Enrolment needs a free seat. Open before the start and while active; closed in grace and after (canvas 39 "Grace" and "Chapter expired"). */
export function canEnrol(c: ChapterLike, seatsUsed: number, today: string): EnrolCheck {
  if (c.kind === "COMMON") return { ok: true, freeSeats: null };
  const s = chapterStatus(c, today);
  if (s.kind === "grace" || s.kind === "expired") return { ok: false, reason: "chapter_ended" };
  const free = (c.seats ?? 0) - seatsUsed;
  return free > 0 ? { ok: true, freeSeats: free } : { ok: false, reason: "no_free_seat" };
}

/** Today's calendar date in India (YYYY-MM-DD): every screen and status uses India time. */
export const todayInIndia = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
