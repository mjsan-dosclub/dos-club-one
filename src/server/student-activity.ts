import "server-only";
import { db } from "@/lib/db";
import { attendanceStatus, combinedSeconds, DEFAULT_THRESHOLD_MINUTES, type AttendanceStatus } from "@/lib/event-attendance";
import { eventStart } from "@/lib/events/time";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";
import { whatsappStatus } from "./events";

// A contact's profile for the admin (OSF StudentActivityPage and student-activity.js): who they are and every event they registered for,
// with attendance worked out by the same rules as the Meeting attendance page. Read only; adjustments are made on the event.
export type StudentEvent = {
  registration_id: number; episode_id: number; episode_number: number | null; title: string | null; event_date: string; event_time: string | null; event_mode: string | null;
  registered_at: string | null; attendance_status: AttendanceStatus; minutes: number; joined: boolean; manually_adjusted: boolean; duration_estimated: boolean;
  zoom_status: string; whatsapp_status: string;
};

export async function getStudentActivity(studentId: number, actor: SessionAdmin) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can open contact profiles");
  const s = await db.osfStudents.findUnique({ where: { id: studentId } });
  if (!s) return null;
  const regs = await db.osfEpisodeRegistrations.findMany({
    where: { student_id: studentId },
    include: { episodes: { include: { attendance_syncs: true } }, attendance_overrides: true, zoom_registration_jobs: true, attendance_participants: { where: { duplicate_of: null } } },
  });
  const events: StudentEvent[] = regs.map((r) => {
    const ep = r.episodes!;
    const sessions = r.attendance_participants.map((p) => ({ id: p.id, join_time: p.join_time?.toISOString() ?? null, leave_time: p.leave_time?.toISOString() ?? null, duration_seconds: p.duration_seconds }));
    const seconds = combinedSeconds(sessions);
    return {
      registration_id: r.id, episode_id: ep.id, episode_number: ep.episode_number, title: ep.title, event_date: ep.event_date ? ep.event_date.toISOString().slice(0, 10) : "", event_time: ep.event_time, event_mode: ep.event_mode,
      registered_at: r.registered_at ? r.registered_at.toISOString() : null,
      attendance_status: attendanceStatus({ overrideStatus: r.attendance_overrides?.status, sessionCount: sessions.length, seconds, thresholdMinutes: ep.attendance_syncs?.threshold_minutes ?? DEFAULT_THRESHOLD_MINUTES, reportComplete: ep.attendance_syncs?.report_complete ?? false }),
      minutes: Math.round((seconds / 60) * 10) / 10, joined: sessions.length > 0, manually_adjusted: !!r.attendance_overrides, duration_estimated: r.attendance_participants.some((p) => !p.join_time || !p.leave_time),
      zoom_status: r.zoom_registration_jobs?.status === "registered" ? "zoom_managed" : (r.zoom_registration_jobs?.invitation_status ?? "not_sent"), whatsapp_status: whatsappStatus(r),
    };
  });
  const start = (e: StudentEvent) => eventStart({ event_date: e.event_date, event_time: e.event_time }) ?? Date.parse(`${e.event_date}T00:00:00Z`);
  events.sort((a, b) => start(b) - start(a) || b.episode_id - a.episode_id);
  const summary = { registrations: events.length, attended: 0, present: 0, partial: 0, absent: 0, not_synced: 0, zoom_minutes: 0 };
  for (const e of events) {
    summary[e.attendance_status]++;
    summary.zoom_minutes += e.minutes;
    if (e.attendance_status === "present" || e.attendance_status === "partial") summary.attended++;
  }
  summary.zoom_minutes = Math.round(summary.zoom_minutes * 10) / 10;
  return {
    student: { id: s.id, full_name: s.full_name, email: s.email, country_code: s.country_code, whatsapp_number: s.whatsapp_number, college: s.college, degree: s.degree, department: s.department, year_of_study: s.year_of_study, gender: s.gender, is_dos_club_member: s.is_dos_club_member, excited_topic: s.excited_topic, created_at: s.created_at ? s.created_at.toISOString() : null },
    events, summary,
  };
}

/** The same activity for a chapter or B2C member, found by their verified sign-in email (any letter case). Null when they have never registered for a session. */
export async function getStudentActivityByEmail(email: string, actor: SessionAdmin) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can open contact profiles");
  const e = email.trim();
  if (!e) return null;
  const s = await db.osfStudents.findFirst({ where: { email: { equals: e, mode: "insensitive" } }, select: { id: true } });
  return s ? getStudentActivity(s.id, actor) : null;
}
