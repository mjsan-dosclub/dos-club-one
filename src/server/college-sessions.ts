import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv-export";
import { PAGE_STEP } from "@/lib/college-students";
import { dayLabel } from "@/lib/student-sessions";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { attendanceFor, sessionLabel, termSessions, type CellStatus, type TermSession } from "./college-attendance";
import { watermark } from "./college-students";
import { HttpError } from "./http";
import { scope } from "./seats";

// Sessions and Session detail for the College admin (boards 91, 92, DC-150, DC-151). Counts and rows are for the admin's own students only (active members of their chapter).

type Meta = { ip?: string; userAgent?: string | null };
export type Counts = { present: number; partial: number; absent: number; pending: number };
const zero = (): Counts => ({ present: 0, partial: 0, absent: 0, pending: 0 });
const bucket = (s: CellStatus): keyof Counts => (s === "present" ? "present" : s === "partial" ? "partial" : s === "absent" ? "absent" : "pending");

async function ownStudents(chapterId: string) {
  return db.member.findMany({ where: { chapterId, status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true } });
}

export type SessionLine = { id: number; title: string; date: string; kind: TermSession["kind"]; counts: Counts | null };
export type SessionsView = { chapterName: string; rows: SessionLine[]; total: number; students: number };

export const sessionsQuery = z.object({ n: z.number().int().min(PAGE_STEP).max(500).default(PAGE_STEP) });

export async function lines(actor: SessionAdmin, now: number) {
  const ch = await scope(actor, { readOnly: true });
  const sessions = await termSessions({ startsOn: ch.startsOn }, now);
  const students = await ownStudents(ch.id);
  const att = await attendanceFor(students, sessions);
  const rows = sessions.map((s): SessionLine => {
    if (s.kind === "upcoming") return { id: s.id, title: sessionLabel(s), date: s.date, kind: s.kind, counts: null };
    const c = zero();
    for (const m of students) c[bucket(att.get(m.id)?.get(s.id)?.status ?? "not_synced")]++;
    // A report that has not arrived means every student is Pending, never Absent (Z03).
    if (s.kind === "pending") return { id: s.id, title: sessionLabel(s), date: s.date, kind: s.kind, counts: { present: 0, partial: 0, absent: 0, pending: students.length } };
    return { id: s.id, title: sessionLabel(s), date: s.date, kind: s.kind, counts: c };
  });
  return { ch, rows, students };
}

export async function listCollegeSessions(actor: SessionAdmin, raw: { n?: number } = {}, now = Date.now()): Promise<SessionsView> {
  const q = sessionsQuery.parse(raw);
  const { ch, rows, students } = await lines(actor, now);
  return { chapterName: ch.name, rows: rows.slice(0, q.n), total: rows.length, students: students.length };
}

/** pastOnly is the Reports page (board 21): sessions that have happened, no Upcoming rows. */
export async function collegeSessionsCsv(actor: SessionAdmin, meta: Meta, now = new Date(), opts: { pastOnly?: boolean } = {}): Promise<string> {
  const { ch, rows: every } = await lines(actor, now.getTime());
  const rows = opts.pastOnly ? every.filter((r) => r.kind !== "upcoming") : every;
  await audit(db, { actorId: actor.id, action: "college.export", entity: "chapter", entityId: ch.id, after: { what: opts.pastOnly ? "reports" : "sessions", rows: rows.length }, ip: meta.ip, userAgent: meta.userAgent });
  const status = { upcoming: "Upcoming", held: "Held", pending: "Report pending" } as const;
  return toCsv(["Session", "Date", "Status", "Present", "Partial", "Absent", "Pending"], rows.map((r) => [r.title, r.date, status[r.kind], r.counts?.present ?? "", r.counts?.partial ?? "", r.counts?.absent ?? "", r.counts?.pending ?? ""]))
    + toCsv([watermark(`${actor.name} (${actor.email})`, ch.name, now)], []);
}

export const detailQuery = z.object({
  q: z.string().trim().max(150).optional(),
  status: z.enum(["present", "partial", "absent", "pending"]).optional(),
  n: z.number().int().min(PAGE_STEP).max(500).default(PAGE_STEP),
});

export type DetailRow = { id: string; name: string; email: string; status: "present" | "partial" | "absent" | "pending"; seconds: number; certificateId: string | null };
export type SessionDetailView = {
  id: number; title: string; date: string; kind: "held" | "pending"; counts: Counts; students: number;
  rows: DetailRow[]; total: number; shown: number;
};

export async function getCollegeSession(actor: SessionAdmin, episodeId: number, raw: z.input<typeof detailQuery> = {}, now = Date.now()): Promise<SessionDetailView> {
  const q = detailQuery.parse(raw);
  const ch = await scope(actor, { readOnly: true });
  const sessions = await termSessions({ startsOn: ch.startsOn }, now);
  const s = sessions.find((x) => x.id === episodeId);
  if (!s || s.kind === "upcoming") throw new HttpError(404, "Session not found");
  const all = await detailRows(ch.id, s, sessions);
  const counts = zero();
  for (const r of all) counts[r.status]++;
  const hit = all.filter((r) => (!q.q || `${r.name} ${r.email}`.toLowerCase().includes(q.q.toLowerCase())) && (!q.status || r.status === q.status));
  return { id: s.id, title: sessionLabel(s), date: s.date, kind: s.kind, counts, students: all.length, rows: hit.slice(0, q.n), total: hit.length, shown: Math.min(q.n, hit.length) };
}

async function detailRows(chapterId: string, s: TermSession, sessions: TermSession[]): Promise<DetailRow[]> {
  const students = await ownStudents(chapterId);
  const att = await attendanceFor(students, sessions);
  const certs = await db.certificate.findMany({ where: { episodeId: s.id, kind: "PARTICIPATION", status: "ISSUED", memberId: { in: students.map((m) => m.id) } }, select: { memberId: true, certificateId: true } });
  const certOf = new Map(certs.map((c) => [c.memberId, c.certificateId]));
  return students.map((m): DetailRow => {
    const a = att.get(m.id)?.get(s.id);
    // Report pending: everyone is Pending, whatever partial data exists.
    const status = s.kind === "pending" ? "pending" : bucket(a?.status ?? "not_synced");
    return { id: m.id, name: m.name, email: m.email, status, seconds: s.kind === "pending" ? 0 : (a?.seconds ?? 0), certificateId: certOf.get(m.id) ?? null };
  });
}

export async function collegeSessionCsv(actor: SessionAdmin, episodeId: number, meta: Meta, now = new Date()): Promise<string> {
  const ch = await scope(actor, { readOnly: true });
  const sessions = await termSessions({ startsOn: ch.startsOn }, now.getTime());
  const s = sessions.find((x) => x.id === episodeId);
  if (!s || s.kind === "upcoming") throw new HttpError(404, "Session not found");
  const rows = await detailRows(ch.id, s, sessions);
  await audit(db, { actorId: actor.id, action: "college.export", entity: "chapter", entityId: ch.id, after: { what: "session", episodeId, rows: rows.length }, ip: meta.ip, userAgent: meta.userAgent });
  const label = { present: "Present", partial: "Partial", absent: "Absent", pending: "Pending" } as const;
  return toCsv(["Student", "Email", "Status", "Time in session (min)", "Certificate"], rows.map((r) => [r.name, r.email, label[r.status], r.status === "pending" ? "" : Math.round((r.seconds / 60) * 10) / 10, r.certificateId ?? "None"]))
    + toCsv([watermark(`${actor.name} (${actor.email})`, ch.name, now)], []);
}

export const minutesLabel = (seconds: number) => `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
export const dateLabel = dayLabel;
