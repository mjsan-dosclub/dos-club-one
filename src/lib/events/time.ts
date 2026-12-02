// Event time rules, ported from the OSF server (server/episode-time.js, event-policy.js). Times are India time (IST, +05:30).
// event_date is a calendar day "YYYY-MM-DD"; event_time is "7:00 PM - 8:00 PM" or "19:00 - 20:00".
export type EventTimes = { event_date: string; event_time: string | null };

export function validDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const t = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day;
}

export function clockMinutes(value: string | null | undefined): number | null {
  const m = String(value ?? "").trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2]);
  if (minute > 59 || (m[3] ? hour < 1 || hour > 12 : hour > 23)) return null;
  if (m[3]) hour = (hour % 12) + (/PM/i.test(m[3]) ? 12 : 0);
  return hour * 60 + minute;
}

function instant(e: EventTimes, end: boolean): number | null {
  const parts = String(e.event_time ?? "").split(/\s*[-–]\s*/);
  const minutes = clockMinutes(end ? (parts.length === 2 ? parts[1] : "") : parts[0]);
  if (!validDay(e.event_date) || parts.length > 2 || minutes === null) return null;
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return Date.parse(`${e.event_date}T${hh}:${mm}:00+05:30`);
}

export const eventStart = (e: EventTimes) => instant(e, false);
export const eventEnd = (e: EventTimes) => instant(e, true);

/** A real schedule: a valid day and a same-day range with the end after the start. */
export function validSchedule(e: EventTimes): boolean {
  const s = eventStart(e);
  const f = eventEnd(e);
  return s !== null && f !== null && f > s;
}

/** Registration closes 30 minutes after the start (OSF). */
export const registrationClosesAt = (e: EventTimes) => {
  const s = eventStart(e);
  return s === null ? null : s + 30 * 60 * 1000;
};

export function registrationIsOpen(e: EventTimes & { is_active?: boolean | null; is_registration_open?: boolean | null }, now = Date.now()): boolean {
  const close = registrationClosesAt(e);
  return e.is_active !== false && e.is_registration_open !== false && close !== null && now <= close;
}

export type EventPolicy = { is_test: boolean; upcoming: boolean; past: boolean; archived: boolean; can_delete: boolean; can_archive: boolean };

/** What an admin may do with an event: delete (trash) a test or an unarchived upcoming event; archive a finished one. */
export function eventPolicy(e: EventTimes & { is_test?: boolean | null; archived_at?: Date | string | null }, now = Date.now()): EventPolicy {
  const s = eventStart(e);
  const f = eventEnd(e);
  const is_test = e.is_test === true;
  const archived = Boolean(e.archived_at);
  const upcoming = s !== null && s > now;
  const past = f !== null && f <= now;
  return { is_test, upcoming, past, archived, can_delete: is_test || (!archived && upcoming), can_archive: !archived && past };
}

/** "1234567890" style Zoom meeting id: 9 to 11 digits, or empty for none. Returns null for empty, throws a message for bad input. */
export function parseMeetingId(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !/^\d{9,11}$/.test(value.trim())) throw new Error("Enter a Zoom Meeting ID containing 9–11 digits (without spaces).");
  return value.trim();
}

/** 19:00 -> "7:00 PM" (how OSF stores times). */
export function clock12(hhmm: string): string | null {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
}

/** "7:00 PM - 8:00 PM" -> { start: "19:00", end: "20:00" } for the time inputs; null when the stored text is not a range. */
export function splitRange(eventTime: string | null): { start: string; end: string } | null {
  const parts = String(eventTime ?? "").split(/\s*[-–]\s*/);
  if (parts.length !== 2) return null;
  const f = (v: string) => {
    const m = clockMinutes(v);
    return m === null ? null : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  };
  const start = f(parts[0]!);
  const end = f(parts[1]!);
  return start && end ? { start, end } : null;
}

/** India time has no daylight saving, so IST is UTC plus 5 hours 30 minutes. */
export function istParts(now: number): { weekday: number; minutes: number; day: string } {
  const d = new Date(now + 5.5 * 3600 * 1000);
  return { weekday: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), day: d.toISOString().slice(0, 10) };
}

/** The Friday job works only on Friday, from 8:45 PM India time (the session ends by 8 PM). DC-034. */
export const isAttendanceJobWindow = (now: number) => {
  const p = istParts(now);
  return p.weekday === 5 && p.minutes >= 20 * 60 + 45;
};

/** The programme week shown on the dashboard (OSF Dashboard.jsx): week 1 until the first Friday session is over, then one more each 7 days, at most 52. */
export const PROGRAM_START = Date.parse("2026-07-17T23:59:59Z");
export const PROGRAM_WEEKS = 52;
export function programWeek(now: number): number {
  if (now <= PROGRAM_START) return 1;
  const days = Math.ceil(Math.abs(now - PROGRAM_START) / 86_400_000);
  return Math.min(PROGRAM_WEEKS, 1 + Math.ceil(days / 7));
}
