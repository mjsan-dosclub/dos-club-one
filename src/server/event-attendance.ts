import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv-export";
import {
  AttendanceInputError, attendanceCsvRows, attendanceStatus, combinedSeconds, DEFAULT_THRESHOLD_MINUTES, matchParticipant, normalizeParticipant,
  type AttendanceStatus, type Participant,
} from "@/lib/event-attendance";
import { pageSchema } from "@/lib/validation/event";
import { eventEnd, isAttendanceJobWindow, istParts } from "@/lib/events/time";
import { getZoom, ZoomError, type ZoomClient } from "./zoom";
import { processZoomJobs } from "./zoom-jobs";
import { z } from "zod";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

// Attendance for events (M3b, DC-046). Ported from the OSF server (server/attendance.js and its routes). Super Admin only.
// OSF stores its own admin numbers in these tables; One's admins have other ids, so those columns stay empty and the actor is written into the audit text and One's audit log.
type Meta = { ip?: string; userAgent?: string | null };
type Tx = Prisma.TransactionClient;

function requireSuperAdmin(a: SessionAdmin) {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage attendance");
}
const bad = (e: unknown): never => {
  if (e instanceof AttendanceInputError) throw new HttpError(e.status, e.message);
  throw e;
};
const by = (a: SessionAdmin) => ` (by ${a.name})`;
const note = (v: unknown) => {
  const s = String(v ?? "").trim();
  if (s.length < 3 || s.length > 1000) throw new HttpError(400, "Choose a valid action and a reason (3–1000 characters).");
  return s;
};

async function lockEpisode(tx: Tx, id: number) {
  const rows = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM osf.episodes WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw new HttpError(404, "Episode not found.");
}

const rowId = (episodeId: number, meetingUuid: string, row: Participant) => createHash("sha256").update(JSON.stringify([String(episodeId), meetingUuid, row])).digest("hex");

/** Replace the participant snapshot of an episode. Manual matches and duplicate decisions survive a re-sync. Used by CSV import and (step 2) the Zoom sync. */
export async function saveAttendance(tx: Tx, o: { episodeId: number; meetingUuid: string; participants: Participant[]; threshold?: number; source: string; complete: boolean; actor: SessionAdmin | null }) {
  const threshold = o.threshold ?? DEFAULT_THRESHOLD_MINUTES;
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 1440) throw new HttpError(400, "Attendance threshold must be 1–1440 minutes.");
  if (typeof o.meetingUuid !== "string" || !o.meetingUuid.trim() || o.meetingUuid.length > 200) throw new HttpError(400, "Provide the meeting instance UUID or an identifiable CSV session reference.");
  await lockEpisode(tx, o.episodeId);
  const regs = await tx.osfEpisodeRegistrations.findMany({ where: { episode_id: o.episodeId }, select: { id: true, students: { select: { email: true } }, zoom_registration_jobs: { select: { registrant_id: true } } } });
  const targets = regs.map((r) => ({ registration_id: r.id, email: r.students?.email ?? null, registrant_id: r.zoom_registration_jobs?.registrant_id ?? null }));
  const old = await tx.osfAttendanceSyncs.findUnique({ where: { episode_id: o.episodeId } });
  if (old && old.meeting_uuid !== o.meetingUuid) throw new HttpError(409, "This episode already has a different meeting instance. Review it before importing another session.");
  const decisions = new Map((await tx.osfAttendanceParticipants.findMany({ where: { episode_id: o.episodeId, OR: [{ match_method: "manual" }, { duplicate_of: { not: null } }] } })).map((r) => [r.id, r]));
  const ids = new Set(o.participants.map((p) => rowId(o.episodeId, o.meetingUuid, p)));
  await tx.osfAttendanceParticipants.deleteMany({ where: { episode_id: o.episodeId } });
  const seen = new Set<string>();
  for (const p of o.participants) {
    const id = rowId(o.episodeId, o.meetingUuid, p);
    if (seen.has(id)) continue; // the same row twice is one row (OSF: ON CONFLICT DO NOTHING)
    seen.add(id);
    const d = decisions.get(id);
    const match = d?.match_method === "manual" ? { registration_id: d.registration_id, match_method: "manual" } : matchParticipant(p, targets);
    // Never discard sole evidence if the original of a duplicate vanished on re-sync.
    const dup = d?.duplicate_of && ids.has(d.duplicate_of) ? d : null;
    await tx.osfAttendanceParticipants.create({
      data: {
        id, episode_id: o.episodeId, registration_id: match.registration_id, registrant_id: p.registrant_id || null, email: p.email || null, name: p.name,
        join_time: p.join_time ? new Date(p.join_time) : null, leave_time: p.leave_time ? new Date(p.leave_time) : null, duration_seconds: p.duration_seconds,
        match_method: match.match_method, duplicate_of: dup?.duplicate_of ?? null, review_note: dup?.review_note ?? null, reviewed_at: dup?.reviewed_at ?? null,
      },
    });
  }
  await tx.osfAttendanceSyncs.upsert({
    where: { episode_id: o.episodeId },
    create: { episode_id: o.episodeId, meeting_uuid: o.meetingUuid, threshold_minutes: threshold, source: o.source, report_complete: o.complete },
    update: { threshold_minutes: threshold, source: o.source, synced_at: new Date(), report_complete: o.complete },
  });
  if (o.complete) await tx.osfAttendanceTasks.updateMany({ where: { episode_id: o.episodeId }, data: { status: "done", last_error: null } });
  await tx.osfAttendanceAudit.create({ data: { episode_id: o.episodeId, action: "sync", detail: `${o.source}: ${o.participants.length} participant rows; complete=${o.complete}; minimum=${threshold} minutes${o.actor ? by(o.actor) : " (automatic)"}` } });
}

export const importSchema = z.object({
  csv: z.string(), meeting_uuid: z.string().trim().min(1, "Enter the meeting instance UUID or a session reference.").max(200),
  threshold_minutes: z.coerce.number().int().min(1).max(1440).default(DEFAULT_THRESHOLD_MINUTES),
  report_complete: z.coerce.boolean().default(false), provider: z.enum(["zoom", "google_meet", "teams", "other"]).default("zoom"),
});

export async function importAttendance(episodeId: number, raw: unknown, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  const v = importSchema.parse(raw);
  let participants: Participant[];
  try { participants = attendanceCsvRows(v.csv); } catch (e) { return bad(e); }
  await db.$transaction(async (tx) => {
    await saveAttendance(tx, { episodeId, meetingUuid: v.meeting_uuid, participants, threshold: v.threshold_minutes, source: `${v.provider}_csv`, complete: v.report_complete, actor });
    await audit(tx, { actorId: actor.id, action: "attendance.import", entity: "event", entityId: String(episodeId), after: { rows: participants.length, complete: v.report_complete }, ...meta });
  });
}

export async function setAdjustment(episodeId: number, registrationId: number, status: string, reason: unknown, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  if (!["present", "absent", "partial", "clear"].includes(status)) throw new HttpError(400, "Choose a valid registration, status, and a reason (3–1000 characters).");
  const n = note(reason);
  await db.$transaction(async (tx) => {
    await lockEpisode(tx, episodeId);
    if (!(await tx.osfEpisodeRegistrations.findFirst({ where: { id: registrationId, episode_id: episodeId }, select: { id: true } }))) throw new HttpError(404, "Registration not found.");
    if (status === "clear") await tx.osfAttendanceOverrides.deleteMany({ where: { registration_id: registrationId } });
    else await tx.osfAttendanceOverrides.upsert({ where: { registration_id: registrationId }, create: { registration_id: registrationId, status, note: n }, update: { status, note: n, updated_at: new Date() } });
    await tx.osfAttendanceAudit.create({ data: { episode_id: episodeId, registration_id: registrationId, action: "override", detail: `${status}: ${n}${by(actor)}` } });
    await audit(tx, { actorId: actor.id, action: "attendance.adjust", entity: "event_registration", entityId: String(registrationId), after: { status }, ...meta });
  });
}

export async function manualMatch(episodeId: number, participantId: string, registrationId: number, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  if (!/^[a-f\d]{64}$/.test(participantId) || !Number.isInteger(registrationId)) throw new HttpError(400, "Choose a participant and registration.");
  await db.$transaction(async (tx) => {
    await lockEpisode(tx, episodeId);
    if (!(await tx.osfEpisodeRegistrations.findFirst({ where: { id: registrationId, episode_id: episodeId }, select: { id: true } }))) throw new HttpError(404, "Registration not found in this episode.");
    const r = await tx.osfAttendanceParticipants.updateMany({ where: { id: participantId, episode_id: episodeId, duplicate_of: null }, data: { registration_id: registrationId, match_method: "manual" } });
    if (!r.count) throw new HttpError(404, "Participant not found.");
    await tx.osfAttendanceAudit.create({ data: { episode_id: episodeId, registration_id: registrationId, action: "manual_match", detail: `${participantId}${by(actor)}` } });
    await audit(tx, { actorId: actor.id, action: "attendance.match", entity: "event_registration", entityId: String(registrationId), ...meta });
  });
}

export async function reviewDuplicate(episodeId: number, o: { participantId: string; targetId?: string; action: "exclude" | "restore"; reason: unknown }, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  const n = note(o.reason);
  if (!/^[a-f\d]{64}$/.test(o.participantId) || !["exclude", "restore"].includes(o.action)) throw new HttpError(400, "Choose a participant, action and a reason (3–1000 characters).");
  await db.$transaction(async (tx) => {
    await lockEpisode(tx, episodeId);
    const src = await tx.osfAttendanceParticipants.findFirst({ where: { id: o.participantId, episode_id: episodeId } });
    if (!src) throw new HttpError(404, "Participant not found in this event.");
    let registrationId: number | null = null;
    if (o.action === "exclude") {
      if (src.duplicate_of || src.registration_id) throw new HttpError(409, "Only an unresolved participant can be marked duplicate. Linked rejoin sessions already combine time.");
      if (!o.targetId || !/^[a-f\d]{64}$/.test(o.targetId) || o.targetId === o.participantId) throw new HttpError(400, "Choose a different original participant record.");
      const target = await tx.osfAttendanceParticipants.findFirst({ where: { id: o.targetId, episode_id: episodeId, duplicate_of: null } });
      if (!target) throw new HttpError(404, "Original participant not found in this event.");
      if (await tx.osfAttendanceParticipants.count({ where: { episode_id: episodeId, duplicate_of: o.participantId } })) throw new HttpError(409, "Restore the duplicate records linked to this original before excluding it.");
      registrationId = target.registration_id;
      await tx.osfAttendanceParticipants.update({ where: { id: o.participantId }, data: { duplicate_of: o.targetId, review_note: n, reviewed_at: new Date() } });
    } else {
      if (!src.duplicate_of) throw new HttpError(409, "This record is not excluded as a duplicate.");
      await tx.osfAttendanceParticipants.update({ where: { id: o.participantId }, data: { duplicate_of: null, review_note: n, reviewed_at: new Date() } });
    }
    await tx.osfAttendanceAudit.create({ data: { episode_id: episodeId, registration_id: registrationId, action: o.action === "exclude" ? "duplicate_excluded" : "duplicate_restored", detail: `${o.participantId}: ${n}${by(actor)}` } });
    await audit(tx, { actorId: actor.id, action: `attendance.duplicate_${o.action}`, entity: "event", entityId: String(episodeId), ...meta });
  });
}

// ---- The report (OSF attendanceReport) ----
export const reportQuerySchema = pageSchema.extend({
  search: z.string().trim().max(150).optional(), college: z.string().trim().max(150).optional(),
  status: z.enum(["present", "partial", "absent", "not_synced"]).optional(), joined: z.enum(["yes", "no"]).optional(),
  sort: z.enum(["newest", "oldest", "name", "name_desc", "minutes_desc", "minutes_asc", "joined_desc", "joined_asc", "status_asc", "status_desc", "sessions_desc", "sessions_asc"]).optional(),
});

export type AttendanceRow = {
  registration_id: number; student_id: number; full_name: string; email: string; college: string | null; registered_at: string | null;
  override_status: string | null; override_note: string | null; minutes: number; duration_seconds: number; joined: boolean; sessions: number; status: AttendanceStatus; duration_estimated: boolean;
};

async function allRows(episodeId: number) {
  const sync = await db.osfAttendanceSyncs.findUnique({ where: { episode_id: episodeId } });
  const participants = await db.osfAttendanceParticipants.findMany({ where: { episode_id: episodeId }, orderBy: [{ name: "asc" }, { id: "asc" }] });
  const regs = await db.osfEpisodeRegistrations.findMany({ where: { episode_id: episodeId, students: { isNot: null } }, include: { students: true, attendance_overrides: true } });
  const live = participants.filter((p) => !p.duplicate_of);
  const byReg = new Map<number, typeof live>();
  for (const p of live) if (p.registration_id !== null) byReg.set(p.registration_id, [...(byReg.get(p.registration_id) ?? []), p]);
  const rows: AttendanceRow[] = regs.map((r) => {
    const sessions = (byReg.get(r.id) ?? []).map((p) => ({ id: p.id, join_time: p.join_time?.toISOString() ?? null, leave_time: p.leave_time?.toISOString() ?? null, duration_seconds: p.duration_seconds }));
    const seconds = combinedSeconds(sessions);
    return {
      registration_id: r.id, student_id: r.students!.id, full_name: r.students!.full_name ?? "", email: r.students!.email ?? "", college: r.students!.college,
      registered_at: r.registered_at ? r.registered_at.toISOString() : null, override_status: r.attendance_overrides?.status ?? null, override_note: r.attendance_overrides?.note ?? null,
      duration_seconds: seconds, minutes: Math.round((seconds / 60) * 10) / 10, joined: sessions.length > 0, sessions: sessions.length,
      status: attendanceStatus({ overrideStatus: r.attendance_overrides?.status, sessionCount: sessions.length, seconds, thresholdMinutes: sync?.threshold_minutes ?? DEFAULT_THRESHOLD_MINUTES, reportComplete: sync?.report_complete ?? false }),
      duration_estimated: (byReg.get(r.id) ?? []).some((p) => !p.join_time || !p.leave_time),
    };
  });
  return { sync, participants, live, rows };
}

const STATUS_ORDER: Record<AttendanceStatus, number> = { present: 0, partial: 1, absent: 2, not_synced: 3 };

function filterRows(rows: AttendanceRow[], q: z.infer<typeof reportQuerySchema>) {
  const s = (q.search ?? "").toLowerCase(), c = (q.college ?? "").toLowerCase();
  const out = rows.filter((r) => (!s || `${r.full_name} ${r.email} ${r.college ?? ""}`.toLowerCase().includes(s)) && (!c || (r.college ?? "").toLowerCase().includes(c)) && (!q.status || r.status === q.status) && (!q.joined || r.joined === (q.joined === "yes")));
  const t = (r: AttendanceRow) => (r.registered_at ? Date.parse(r.registered_at) : 0);
  const sorts: Record<string, (a: AttendanceRow, b: AttendanceRow) => number> = {
    newest: (a, b) => t(b) - t(a), oldest: (a, b) => t(a) - t(b), name: (a, b) => a.full_name.localeCompare(b.full_name), name_desc: (a, b) => b.full_name.localeCompare(a.full_name),
    minutes_desc: (a, b) => b.duration_seconds - a.duration_seconds, minutes_asc: (a, b) => a.duration_seconds - b.duration_seconds,
    joined_desc: (a, b) => Number(b.joined) - Number(a.joined), joined_asc: (a, b) => Number(a.joined) - Number(b.joined),
    status_asc: (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status], status_desc: (a, b) => STATUS_ORDER[b.status] - STATUS_ORDER[a.status],
    sessions_desc: (a, b) => b.sessions - a.sessions, sessions_asc: (a, b) => a.sessions - b.sessions,
  };
  return out.sort((a, b) => sorts[q.sort ?? "newest"]!(a, b) || b.registration_id - a.registration_id);
}

export async function attendanceReport(episodeId: number, rawQuery: unknown, actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const q = reportQuerySchema.parse(rawQuery);
  const ep = await db.osfEpisodes.findUnique({ where: { id: episodeId } });
  if (!ep) throw new HttpError(404, "Episode not found.");
  const { sync, participants, live, rows } = await allRows(episodeId);
  const counts = rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {});
  const filtered = filterRows(rows, q);
  const unmatched = live.filter((p) => p.registration_id === null);
  return {
    episode: { id: ep.id, episode_number: ep.episode_number, title: ep.title, zoom_meeting_id: ep.zoom_meeting_id },
    sync: sync ? { meeting_uuid: sync.meeting_uuid, threshold_minutes: sync.threshold_minutes, source: sync.source, synced_at: sync.synced_at.toISOString(), report_complete: sync.report_complete } : null,
    automatic_sync: await db.osfAttendanceTasks.findUnique({ where: { episode_id: episodeId } }).then((t) => (t ? { status: t.status, last_error: t.last_error, next_attempt_at: t.next_attempt_at.toISOString() } : null)),
    data: filtered.slice((q.page - 1) * q.page_size, q.page * q.page_size), total: filtered.length, page: q.page, page_size: q.page_size, counts,
    unmatched: unmatched.map((p) => ({ id: p.id, name: p.name, email: p.email, duration_seconds: p.duration_seconds })),
    registration_options: unmatched.length ? rows.map((r) => ({ registration_id: r.registration_id, full_name: r.full_name, email: r.email })) : [],
    excluded_duplicates: participants.filter((p) => p.duplicate_of).map((p) => ({ id: p.id, name: p.name, email: p.email, duration_seconds: p.duration_seconds, duplicate_of: p.duplicate_of, review_note: p.review_note })),
    participant_options: live.map((p) => ({ id: p.id, name: p.name, email: p.email, duration_seconds: p.duration_seconds, registration_id: p.registration_id })),
    audit: (await db.osfAttendanceAudit.findMany({ where: { episode_id: episodeId }, orderBy: [{ created_at: "desc" }, { id: "desc" }], take: 50 })).map((a) => ({ id: a.id, action: a.action, detail: a.detail, created_at: a.created_at.toISOString() })),
  };
}

/** The filtered attendance as a CSV file (all pages). */
export async function attendanceCsv(episodeId: number, rawQuery: unknown, actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const q = reportQuerySchema.parse(rawQuery);
  if (!(await db.osfEpisodes.findUnique({ where: { id: episodeId }, select: { id: true } }))) throw new HttpError(404, "Episode not found.");
  const { rows } = await allRows(episodeId);
  return toCsv(["Name", "Email", "College", "Registered (IST)", "Minutes", "Sessions", "Status", "Adjustment", "Reason"],
    filterRows(rows, q).map((r) => [r.full_name, r.email, r.college, r.registered_at ? new Date(r.registered_at).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "", r.minutes, r.sessions, r.status, r.override_status ?? "", r.override_note ?? ""]));
}

// ---- Sync from Zoom and the Friday job (OSF syncEpisodeAttendance and outreach-workers) ----
const toHttp = (e: unknown): never => {
  if (e instanceof ZoomError) throw new HttpError(e.status === 202 ? 409 : e.status, e.message);
  throw e;
};

/** Pull the finished session's report from Zoom and save it as a complete snapshot. actor null = the automatic Friday job. */
export async function syncFromZoom(episodeId: number, o: { meetingUuid?: string; threshold?: number } = {}, actor: SessionAdmin | null, zoom: ZoomClient = getZoom(), meta: Meta = {}) {
  if (actor) requireSuperAdmin(actor);
  const ep = await db.osfEpisodes.findUnique({ where: { id: episodeId } });
  if (!ep) throw new HttpError(404, "Episode not found.");
  if (!ep.zoom_meeting_id) throw new HttpError(400, "Link a Zoom meeting to this episode first.");
  if (!zoom.configured()) throw new HttpError(503, "Zoom is not connected yet. The owner must add the Zoom settings.");
  const previous = await db.osfAttendanceSyncs.findUnique({ where: { episode_id: episodeId } });
  let report;
  try { report = await zoom.attendance(ep.zoom_meeting_id, previous?.meeting_uuid || o.meetingUuid); } catch (e) { return toHttp(e); }
  const expected = ep.event_date ? ep.event_date.toISOString().slice(0, 10) : "";
  if (istParts(Date.parse(report.startTime)).day !== expected) throw new HttpError(409, "The Zoom session date does not match this episode. Select the correct meeting instance UUID.");
  let participants: Participant[];
  try { participants = report.participants.map((p) => normalizeParticipant(p)); } catch (e) { return bad(e); }
  await db.$transaction(async (tx) => {
    await saveAttendance(tx, { episodeId, meetingUuid: report.meetingUuid, participants, threshold: o.threshold ?? previous?.threshold_minutes ?? DEFAULT_THRESHOLD_MINUTES, source: "zoom_api", complete: true, actor });
    await audit(tx, { actorId: actor?.id ?? null, action: "attendance.zoom_sync", entity: "event", entityId: String(episodeId), after: { rows: participants.length }, ...meta });
  });
}

/**
 * Friday night job (DC-034). Only on Friday from 8:45 PM India time. Makes a task for each recent online episode that has ended (plus 30 minutes) and has no complete
 * attendance yet, syncs each one, and registers students still waiting for their Zoom link. Safe to run twice: finished work is not repeated.
 */
export async function runAttendanceJob(o: { now?: number; zoom?: ZoomClient; force?: boolean } = {}) {
  const now = o.now ?? Date.now();
  const zoom = o.zoom ?? getZoom();
  if (!o.force && !isAttendanceJobWindow(now)) return { skipped: "Not Friday after 8:45 PM India time." } as const;
  if (!zoom.configured()) return { skipped: "Zoom is not connected." } as const;
  const today = istParts(now).day;
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - 14 * 86400_000);
  const recent = await db.osfEpisodes.findMany({
    where: { zoom_meeting_id: { not: null }, archived_at: null, event_date: { gte: from, lte: new Date(`${today}T00:00:00Z`) } },
  });
  for (const e of recent) {
    const done = await db.osfAttendanceSyncs.findFirst({ where: { episode_id: e.id, report_complete: true } });
    const end = eventEnd({ event_date: e.event_date!.toISOString().slice(0, 10), event_time: e.event_time });
    if (!done && end !== null && end + 30 * 60_000 <= now) await db.osfAttendanceTasks.upsert({ where: { episode_id: e.id }, create: { episode_id: e.id }, update: {} });
  }
  let synced = 0, failed = 0;
  const tasks = await db.osfAttendanceTasks.findMany({ where: { status: "pending", next_attempt_at: { lte: new Date(now) } }, orderBy: { next_attempt_at: "asc" }, take: 5 });
  for (const t of tasks) {
    if (await db.osfAttendanceSyncs.findFirst({ where: { episode_id: t.episode_id, report_complete: true } })) { await db.osfAttendanceTasks.update({ where: { episode_id: t.episode_id }, data: { status: "done" } }); continue; }
    try {
      await syncFromZoom(t.episode_id, {}, null, zoom);
      await db.osfAttendanceTasks.update({ where: { episode_id: t.episode_id }, data: { status: "done", attempts: { increment: 1 }, last_error: null } });
      synced++;
    } catch (e) {
      failed++;
      const safe = e instanceof HttpError ? e.publicMessage : "Automatic attendance sync could not complete. Try a manual sync.";
      await db.osfAttendanceTasks.update({ where: { episode_id: t.episode_id }, data: { attempts: { increment: 1 }, last_error: safe, next_attempt_at: new Date(now + Math.min(86400, 1800 * 2 ** Math.min(t.attempts, 5)) * 1000) } });
      if (e instanceof HttpError && e.status === 429) break;
    }
  }
  const registered = await processZoomJobs({ limit: 50, zoom, now: () => now });
  return { synced, failed, registered } as const;
}

export { normalizeParticipant };
