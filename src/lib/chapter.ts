// Chapter rules (canvas 39, 40, 20; SCOPE: 52 weeks, 7-day grace). Pure logic on calendar dates written YYYY-MM-DD (India).
// The term runs 52 weeks, i.e. 364 days after the start date, so 1 Jan 2027 ends on 31 Dec 2027.

export const TERM_DAYS = 52 * 7; // last active day = start + 364 days
export const GRACE_DAYS = 7;

export type ChapterLike = { kind: "COLLEGE" | "COMMON"; startsOn: string; endsOn: string; seats: number | null; suspended?: boolean; accessUntil?: string | null };
export type ChapterStatus = { kind: "not_started" } | { kind: "active" } | { kind: "grace"; daysLeft: number } | { kind: "expired" } | { kind: "always_on" } | { kind: "suspended" } | { kind: "exception"; until: string };

const DAY = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const toStr = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => toStr(toMs(d) + n * DAY);
export const termEnd = (startsOn: string) => addDays(startsOn, TERM_DAYS);

export function chapterStatus(c: ChapterLike, today: string): ChapterStatus {
  if (c.kind === "COMMON") return { kind: "always_on" };
  if (c.suspended) return { kind: "suspended" };
  if (today < c.startsOn) return { kind: "not_started" };
  if (today <= c.endsOn) return { kind: "active" };
  const graceEnd = addDays(c.endsOn, GRACE_DAYS);
  if (today <= graceEnd) return { kind: "grace", daysLeft: Math.round((toMs(graceEnd) - toMs(today)) / DAY) };
  // Board 98 "Allow access for a limited time": after the grace, access continues until the chosen day, then stops by itself.
  if (c.accessUntil && today <= c.accessUntil) return { kind: "exception", until: c.accessUntil };
  return { kind: "expired" };
}

/** A student in a college chapter ends with the chapter (a replacement does not extend it); a common-chapter member gets 52 weeks from joining. */
export function memberTermEnd(c: ChapterLike, joinedOn: string): string {
  return c.kind === "COMMON" ? termEnd(joinedOn) : c.endsOn;
}

export type EnrolCheck = { ok: true; freeSeats: number | null } | { ok: false; reason: "no_free_seat" | "chapter_ended" | "chapter_suspended" };

/** Enrolment needs a free seat. Open before the start and while active; closed in grace and after (canvas 39 "Grace" and "Chapter expired"). */
export function canEnrol(c: ChapterLike, seatsUsed: number, today: string): EnrolCheck {
  if (c.kind === "COMMON") return { ok: true, freeSeats: null };
  const s = chapterStatus(c, today);
  if (s.kind === "suspended") return { ok: false, reason: "chapter_suspended" };
  if (s.kind === "grace" || s.kind === "expired") return { ok: false, reason: "chapter_ended" };
  const free = (c.seats ?? 0) - seatsUsed;
  return free > 0 ? { ok: true, freeSeats: free } : { ok: false, reason: "no_free_seat" };
}

/** Today's calendar date in India (YYYY-MM-DD): every screen and status uses India time. */
/** A member who takes a seat today: not deactivated, and not a student whose expiry date (not kept at the college's renewal, DC-203) has come. */
export const liveMember = (today: string) => ({ status: { not: "DEACTIVATED" as const }, OR: [{ expiresOn: null }, { expiresOn: { gt: new Date(`${today}T00:00:00Z`) } }] });
export const todayInIndia = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export type StudentAccess = { ok: true; grace?: { daysLeft: number } } | { ok: false; reason: "not_started" | "expired" | "suspended"; on?: string };

/** May a student of this chapter use the app today? Grace still allows it (canvas 06); before the start, after the grace and while suspended it does not. */
export function studentAccess(c: ChapterLike, today: string): StudentAccess {
  const s = chapterStatus(c, today);
  switch (s.kind) {
    case "always_on":
    case "active":
      return { ok: true };
    case "exception":
      return { ok: true };
    case "grace":
      return { ok: true, grace: { daysLeft: s.daysLeft } };
    case "not_started":
      return { ok: false, reason: "not_started", on: c.startsOn };
    case "expired":
      return { ok: false, reason: "expired", on: c.endsOn };
    case "suspended":
      return { ok: false, reason: "suspended" };
  }
}
