import Papa from "papaparse";

// Attendance rules for events (SCOPE, DC-046), ported from the OSF server (server/attendance.js).
// Present: at least the episode's minimum minutes (default 30). Partial: 10 to 29. Absent: under 10, or no join evidence once a complete report is in.
// Certificate (M3c): 40 minutes or more. Status is worked out when shown, never stored.
export const PARTIAL_MINUTES = 10;
export const CERTIFICATE_MINUTES = 40;
export const DEFAULT_THRESHOLD_MINUTES = 30;

export type AttendanceStatus = "present" | "partial" | "absent" | "not_synced";
export class AttendanceInputError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export function attendanceStatus(o: { overrideStatus?: string | null; sessionCount: number; seconds: number; thresholdMinutes?: number; reportComplete?: boolean }): AttendanceStatus {
  if (o.overrideStatus === "present" || o.overrideStatus === "partial" || o.overrideStatus === "absent") return o.overrideStatus;
  const threshold = (o.thresholdMinutes ?? DEFAULT_THRESHOLD_MINUTES) * 60;
  if (!o.sessionCount) return o.reportComplete ? "absent" : "not_synced";
  if (o.seconds >= threshold) return "present";
  if (o.seconds >= PARTIAL_MINUTES * 60) return "partial";
  return "absent";
}

export type Participant = {
  registrant_id: string; email: string; name: string; join_time: string | null; leave_time: string | null; duration_seconds: number;
};

const normEmail = (v: unknown) => String(v ?? "").trim().toLowerCase();

export function normalizeParticipant(row: Record<string, unknown>): Participant {
  const join = Date.parse(String(row.join_time ?? ""));
  const leave = Date.parse(String(row.leave_time ?? ""));
  const duration = Number(row.duration_seconds ?? row.duration ?? 0);
  if (!Number.isFinite(duration) || duration < 0 || duration > 86400 * 7) throw new AttendanceInputError("Invalid participant duration.");
  if ((row.join_time && !Number.isFinite(join)) || (row.leave_time && !Number.isFinite(leave)) || (Number.isFinite(join) && Number.isFinite(leave) && leave < join)) {
    throw new AttendanceInputError("Invalid join/leave timestamps. Use ISO timestamps with timezone for CSV imports.");
  }
  return {
    registrant_id: String(row.registrant_id ?? ""),
    email: normEmail(row.user_email || row.email),
    name: String(row.name || row.user_name || "").slice(0, 255),
    join_time: Number.isFinite(join) ? new Date(join).toISOString() : null,
    leave_time: Number.isFinite(leave) ? new Date(leave).toISOString() : null,
    duration_seconds: Number.isFinite(join) && Number.isFinite(leave) ? Math.floor((leave - join) / 1000) : Math.floor(duration),
  };
}

type Timed = { id?: string; join_time?: string | null; leave_time?: string | null; duration_seconds?: number | bigint | null; duplicate_of?: string | null };

/** Seconds actually spent in the session: overlapping joins count once, gaps do not count; rows without times add their duration once each. */
export function combinedSeconds(rows: Timed[]): number {
  const intervals: [number, number][] = [];
  const withoutTimes = new Set<string>();
  let duration = 0;
  for (const row of rows) {
    if (row.duplicate_of) continue;
    if (row.join_time && row.leave_time) intervals.push([Date.parse(row.join_time), Date.parse(row.leave_time)]);
    else {
      const key = row.id ?? JSON.stringify(row);
      if (!withoutTimes.has(key)) {
        duration += Number(row.duration_seconds ?? 0);
        withoutTimes.add(key);
      }
    }
  }
  intervals.sort((a, b) => a[0] - b[0]);
  let start: number | undefined, end = 0;
  for (const [a, b] of intervals) {
    if (start === undefined) { start = a; end = b; }
    else if (a <= end) end = Math.max(end, b);
    else { duration += (end - start) / 1000; start = a; end = b; }
  }
  if (start !== undefined) duration += (end - start) / 1000;
  return Math.floor(duration);
}

export type MatchTarget = { registration_id: number; email: string | null; registrant_id: string | null };

/** By Zoom registrant ID, else by one single matching email. An unknown ID is never attributed to someone else. */
export function matchParticipant(p: { registrant_id: string; email: string }, regs: MatchTarget[]): { registration_id: number | null; match_method: "registrant_id" | "email" | "unmatched" } {
  if (p.registrant_id) {
    const m = regs.filter((r) => r.registrant_id === p.registrant_id);
    return m.length === 1 ? { registration_id: m[0]!.registration_id, match_method: "registrant_id" } : { registration_id: null, match_method: "unmatched" };
  }
  if (p.email) {
    const m = regs.filter((r) => normEmail(r.email) === p.email);
    if (m.length === 1) return { registration_id: m[0]!.registration_id, match_method: "email" };
  }
  return { registration_id: null, match_method: "unmatched" };
}

const header = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

/** A past attendance report (Zoom, Google Meet or Teams) as participants. Zoom portal durations are minutes. */
export function attendanceCsvRows(csv: string): Participant[] {
  if (typeof csv !== "string" || !csv.trim() || new TextEncoder().encode(csv).length > 5 * 1024 * 1024) throw new AttendanceInputError("Choose a non-empty CSV file up to 5 MB.");
  const parsed = Papa.parse<Record<string, string>>(csv.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true, transformHeader: header, transform: (v) => v.trim() });
  const columns = parsed.meta.fields ?? [];
  if (parsed.errors.some((e) => e.type !== "Delimiter") || !parsed.data.length || parsed.data.length > 10000) throw new AttendanceInputError("CSV must contain a header and 1–10,000 data rows, with matching columns.");
  if (new Set(columns).size !== columns.length) throw new AttendanceInputError("CSV contains duplicate column headers.");
  if (!columns.some((c) => ["email", "user_email", "registrant_id"].includes(c))) throw new AttendanceInputError("Attendance CSV needs Email, User Email or Registrant ID.");
  if (!columns.some((c) => ["duration_minutes", "duration", "duration_seconds"].includes(c)) && !(columns.includes("join_time") && columns.includes("leave_time"))) {
    throw new AttendanceInputError("Include Duration (Minutes), Duration Seconds, or ISO Join Time and Leave Time columns.");
  }
  return parsed.data.map((row) => {
    for (const t of [row.join_time, row.leave_time]) {
      if (t && !/T.*(?:Z|[+-]\d\d:\d\d)$/.test(t)) throw new AttendanceInputError("Convert Join Time and Leave Time to ISO timestamps with timezone, or import duration columns only.");
    }
    return normalizeParticipant({ ...row, duration_seconds: row.duration_seconds || Number(row.duration_minutes || row.duration || 0) * 60 });
  });
}
