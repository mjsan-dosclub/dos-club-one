import { eventEnd, eventStart, istParts, type EventTimes } from "@/lib/events/time";
import { CERTIFICATE_MINUTES, type AttendanceStatus } from "@/lib/event-attendance";

// Student area rules (DC-053): when Join opens, what the Certificate column says, which week of 52 a chapter is in.

export const JOIN_OPENS_MINUTES_BEFORE = 15;

export const joinOpensAt = (e: EventTimes): number | null => {
  const s = eventStart(e);
  return s === null ? null : s - JOIN_OPENS_MINUTES_BEFORE * 60_000;
};

/** "before" the button is off, "open" it works, "over" the session has ended (or has no valid time). */
export function joinState(e: EventTimes, now: number): "before" | "open" | "over" {
  const opens = joinOpensAt(e);
  const end = eventEnd(e);
  if (opens === null || end === null || now >= end) return "over";
  return now >= opens ? "open" : "before";
}

export type CertificateColumn = "download" | "dash" | "waiting" | "needs_40" | "none_under_40" | "eligible";

/** Canvas 09 Certificate column. Time is counted to the second: 40:00 or more earns it (SCOPE). "Download" shows once a certificate is issued (step 2). */
export function certificateColumn(o: { upcoming: boolean; status: AttendanceStatus; seconds: number; reportComplete: boolean }): CertificateColumn {
  if (o.upcoming) return "dash";
  if (o.status === "not_synced") return "waiting";
  if (o.seconds >= CERTIFICATE_MINUTES * 60) return "eligible";
  return o.status === "present" ? "none_under_40" : "needs_40";
}

/** Week of 52 counted from the chapter's first day (India date), at least 1, at most 52. */
export function chapterWeek(startsOn: string, now: number): number {
  const start = Date.parse(`${startsOn}T00:00:00+05:30`);
  const today = Date.parse(`${istParts(now).day}T00:00:00+05:30`);
  if (Number.isNaN(start) || today <= start) return 1;
  return Math.min(52, 1 + Math.floor((today - start) / (7 * 86_400_000)));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "Fri 4 Dec" or, long, "Friday 4 Dec 2026" from a yyyy-mm-dd day (a calendar date, no time zone involved). */
export function dayLabel(day: string, long = false): string {
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  const name = DAYS[d.getUTCDay()]!;
  return `${long ? name : name.slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${long ? ` ${d.getUTCFullYear()}` : ""}`;
}

/** Only web addresses are ever turned into links (materials and recording come from admin-typed text). */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
