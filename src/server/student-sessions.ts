import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { addDays, GRACE_DAYS, studentAccess, todayInIndia } from "@/lib/chapter";
import { chapterWeek, certificateColumn, joinState, joinOpensAt, type CertificateColumn } from "@/lib/student-sessions";
import { attendanceStatus, combinedSeconds, DEFAULT_THRESHOLD_MINUTES, type AttendanceStatus } from "@/lib/event-attendance";
import { eventEnd, eventStart, programWeek, registrationIsOpen } from "@/lib/events/time";
import { enqueueZoomRegistrations, processZoomJobs } from "./zoom-jobs";
import { HttpError } from "./http";

// The student side of the Friday sessions (M3c step 1, DC-053). A student sees only their own registrations and attendance:
// every function takes the signed-in member's id and looks the OSF contact up from that member's verified email.

export type SessionRow = {
  id: number; episode_number: number | null; title: string | null; event_date: string; event_time: string | null; event_mode: string | null;
  upcoming: boolean; registered: boolean; can_register: boolean; status: AttendanceStatus | "registered"; minutes: number; seconds: number; certificate: CertificateColumn;
};

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

async function memberOrThrow(memberId: string) {
  const m = await db.member.findUnique({ where: { id: memberId } });
  if (!m || m.status === "DEACTIVATED") throw new HttpError(403, "Not allowed");
  return m;
}

/** The OSF contact for this member (verified email, any letter case), or null when they have never registered for a session. */
export async function contactOf(email: string) {
  return db.osfStudents.findFirst({ where: { email: { equals: email.trim(), mode: "insensitive" } } });
}

const visible: Prisma.OsfEpisodesWhereInput = { is_test: false, OR: [{ is_active: true }, { is_active: null }] };

export type RegWithAttendance = Awaited<ReturnType<typeof loadRegistrations>>[number];
export async function loadRegistrations(studentId: number) {
  return db.osfEpisodeRegistrations.findMany({
    where: { student_id: studentId, episodes: { is_test: false } },
    include: { episodes: { include: { attendance_syncs: true } }, attendance_overrides: true, zoom_registration_jobs: true, attendance_participants: { where: { duplicate_of: null } } },
  });
}

export function attendanceOf(r: RegWithAttendance) {
  const parts = r.attendance_participants.map((p) => ({ join_time: p.join_time?.toISOString() ?? null, leave_time: p.leave_time?.toISOString() ?? null, duration_seconds: p.duration_seconds ?? 0 }));
  const seconds = combinedSeconds(parts as Parameters<typeof combinedSeconds>[0]);
  const status = attendanceStatus({
    overrideStatus: r.attendance_overrides?.status, sessionCount: parts.length, seconds,
    thresholdMinutes: r.episodes?.attendance_syncs?.threshold_minutes ?? DEFAULT_THRESHOLD_MINUTES, reportComplete: r.episodes?.attendance_syncs?.report_complete === true,
  });
  return { seconds, status, reportComplete: r.episodes?.attendance_syncs?.report_complete === true };
}

export async function listSessions(memberId: string, now = Date.now()): Promise<SessionRow[]> {
  const m = await memberOrThrow(memberId);
  const contact = await contactOf(m.email);
  const regs = contact ? await loadRegistrations(contact.id) : [];
  const byEpisode = new Map(regs.map((r) => [r.episode_id, r]));
  const issued = new Set((await db.certificate.findMany({ where: { memberId, status: "ISSUED" }, select: { episodeId: true } })).map((c) => c.episodeId));
  const open = await db.osfEpisodes.findMany({ where: { ...visible, archived_at: null } });
  const episodes = new Map<number, (typeof open)[number]>();
  for (const e of open) episodes.set(e.id, e);
  for (const r of regs) if (r.episodes && !episodes.has(r.episodes.id)) episodes.set(r.episodes.id, r.episodes);
  const rows: SessionRow[] = [];
  for (const e of episodes.values()) {
    const t = { event_date: day(e.event_date), event_time: e.event_time };
    const start = eventStart(t);
    const upcoming = start !== null && eventEnd(t) !== null && now < eventEnd(t)!;
    const reg = byEpisode.get(e.id);
    if (!reg && !upcoming) continue; // a past session the student never registered for is not theirs
    const a = reg ? attendanceOf(reg) : null;
    const status: SessionRow["status"] = upcoming ? "registered" : (a?.status ?? "not_synced");
    rows.push({
      id: e.id, episode_number: e.episode_number, title: e.title, event_date: t.event_date, event_time: e.event_time, event_mode: e.event_mode,
      upcoming, registered: !!reg, can_register: !reg && registrationIsOpen({ ...t, is_active: e.is_active, is_registration_open: e.is_registration_open }, now), status,
      minutes: a ? Math.round((a.seconds / 60) * 10) / 10 : 0,
      seconds: a?.seconds ?? 0,
      certificate: issued.has(e.id) ? "download" : certificateColumn({ upcoming, status: a?.status ?? "not_synced", seconds: a?.seconds ?? 0, reportComplete: a?.reportComplete ?? false }),
    });
  }
  rows.sort((x, y) => (eventStart({ event_date: y.event_date, event_time: y.event_time }) ?? 0) - (eventStart({ event_date: x.event_date, event_time: x.event_time }) ?? 0));
  return rows;
}

/** One tap on Register (DC-053 A). Safe to repeat: one contact, one registration, one Zoom job. */
export async function registerForSession(memberId: string, episodeId: number, now = Date.now()): Promise<{ registrationId: number; already: boolean }> {
  const m = await memberOrThrow(memberId);
  const e = await db.osfEpisodes.findUnique({ where: { id: episodeId } });
  if (!e || e.is_test || e.archived_at) throw new HttpError(404, "Session not found");
  if (!registrationIsOpen({ event_date: day(e.event_date), event_time: e.event_time, is_active: e.is_active, is_registration_open: e.is_registration_open }, now)) throw new HttpError(409, "Registration for this session is closed");
  const result = await db.$transaction(async (tx) => {
    let contact = await tx.osfStudents.findFirst({ where: { email: { equals: m.email.trim(), mode: "insensitive" } } });
    if (!contact) {
      const taken = m.mobile ? await tx.osfStudents.findUnique({ where: { whatsapp_number: m.mobile } }) : null;
      contact = await tx.osfStudents.create({ data: { email: m.email.trim(), full_name: m.name, college: m.college, year_of_study: m.yearOfStudy, whatsapp_number: m.mobile && !taken ? m.mobile : null } });
    }
    const existing = await tx.osfEpisodeRegistrations.findFirst({ where: { student_id: contact.id, episode_id: episodeId } });
    if (existing) return { registrationId: existing.id, already: true };
    const reg = await tx.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: episodeId } });
    await enqueueZoomRegistrations(tx, episodeId);
    return { registrationId: reg.id, already: false };
  });
  // Give the student their personal link at once when Zoom answers; if it does not, the job stays pending for the Friday run.
  if (!result.already) // The job is due "now" by the database clock, so ask a moment ahead of ours to avoid missing it by a millisecond.
  if (!result.already) await processZoomJobs({ limit: 1, registrationId: result.registrationId, now: () => Date.now() + 5000 }).catch(() => 0);
  return result;
}

export type SessionDetail = {
  id: number; episode_number: number | null; title: string | null; event_date: string; event_time: string | null; event_mode: string | null;
  recap: string | null; upcoming: boolean; registered: boolean; can_register: boolean;
  join: { state: "before" | "open" | "over"; opens_at: number | null; url: string | null };
  attendance: { status: AttendanceStatus; minutes: number; certificate: CertificateColumn } | null;
  lounge: { notes: string | null; recording_url: string | null; materials: unknown } | null;
  speaker: { name: string | null; designation: string | null; photo: string | null };
};

export async function getSession(memberId: string, episodeId: number, now = Date.now()): Promise<SessionDetail | null> {
  const m = await memberOrThrow(memberId);
  const e = await db.osfEpisodes.findUnique({ where: { id: episodeId }, omit: { presenter_photo_url: false } }); // one session's page shows the speaker
  if (!e || e.is_test || e.is_active === false) return null;
  const contact = await contactOf(m.email);
  const reg = contact ? (await loadRegistrations(contact.id)).find((r) => r.episode_id === episodeId) : undefined;
  if (e.archived_at && !reg) return null;
  const t = { event_date: day(e.event_date), event_time: e.event_time };
  const end = eventEnd(t);
  const upcoming = end !== null && now < end;
  const a = reg ? attendanceOf(reg) : null;
  const hasCert = !!(await db.certificate.findFirst({ where: { memberId, episodeId, status: "ISSUED" }, select: { id: true } }));
  const joined = a?.status === "present" || a?.status === "partial";
  return {
    id: e.id, episode_number: e.episode_number, title: e.title, event_date: t.event_date, event_time: e.event_time, event_mode: e.event_mode, recap: e.recap, upcoming,
    registered: !!reg, can_register: !reg && registrationIsOpen({ ...t, is_active: e.is_active, is_registration_open: e.is_registration_open }, now),
    // The link is personal (DC-053 B, C): only for the registered student, and only when Zoom has issued it.
    join: { state: joinState(t, now), opens_at: joinOpensAt(t), url: reg?.zoom_registration_jobs?.status === "registered" ? (reg.zoom_registration_jobs.join_url ?? null) : null },
    attendance: reg && !upcoming && a ? { status: a.status, minutes: Math.round((a.seconds / 60) * 10) / 10, certificate: hasCert ? "download" : certificateColumn({ upcoming, status: a.status, seconds: a.seconds, reportComplete: a.reportComplete }) } : null,
    // The attendee lounge opens only to a student who was in the call.
    lounge: joined ? { notes: e.lounge_notes, recording_url: e.recording_url, materials: e.materials } : null,
    speaker: { name: e.presenter_name, designation: e.presenter_designation, photo: e.presenter_photo_url },
  };
}

/** The chapter ended but the 7-day grace still lets the student in (canvas 06 "Grace period"): when it ended, how many days are left, and the last day. */
export function graceOf(c: { kind: "COLLEGE" | "COMMON"; startsOn: Date; endsOn: Date; seats: number | null; suspendedAt: Date | null; accessUntil?: Date | null; adminEmail?: string | null; name?: string }, now = Date.now()) {
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const a = studentAccess({ kind: c.kind, startsOn: ymd(c.startsOn), endsOn: ymd(c.endsOn), seats: c.seats, suspended: !!c.suspendedAt, accessUntil: c.accessUntil ? ymd(c.accessUntil) : null }, todayInIndia(new Date(now)));
  return a.ok && a.grace ? { endedOn: ymd(c.endsOn), daysLeft: a.grace.daysLeft, until: addDays(ymd(c.endsOn), GRACE_DAYS), adminEmail: c.adminEmail ?? null } : null;
}

export async function homeData(memberId: string, now = Date.now()) {
  const m = await db.member.findUnique({ where: { id: memberId }, include: { chapter: true } });
  if (!m || m.status === "DEACTIVATED") throw new HttpError(403, "Not allowed");
  const rows = await listSessions(memberId, now);
  const upcoming = rows.filter((r) => r.upcoming).sort((x, y) => (eventStart({ event_date: x.event_date, event_time: x.event_time }) ?? 0) - (eventStart({ event_date: y.event_date, event_time: y.event_time }) ?? 0));
  const next = upcoming[0] ?? null;
  const detail = next ? await getSession(memberId, next.id, now) : null;
  return {
    name: m.name,
    chapter: m.chapter ? { name: m.chapter.name, validUntil: day(m.chapter.endsOn), week: chapterWeek(day(m.chapter.startsOn), now) } : { name: "DOS Club", validUntil: null, week: programWeek(now) },
    grace: m.chapter ? graceOf(m.chapter, now) : null,
    next: next && detail ? { row: next, detail } : null,
    recent: rows.filter((r) => !r.upcoming).slice(0, 3),
  };
}
