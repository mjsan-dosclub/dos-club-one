import "server-only";
import { db } from "@/lib/db";
import { eventEnd } from "@/lib/events/time";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";
import { enqueueZoomRegistrations } from "./zoom-jobs";

// Admin-added participants (OSF participants.js): pick an existing contact, or create one from a Zoom guest's name and email, and link that
// guest's session in the same step. Super Admin only.
type Meta = { ip?: string; userAgent?: string | null };
function requireSuperAdmin(a: SessionAdmin) {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can add participants");
}
const intId = (v: unknown, label: string) => {
  if (!/^[1-9]\d{0,9}$/.test(String(v ?? "")) || Number(v) > 2147483647) throw new HttpError(400, `Choose a valid ${label}.`);
  return Number(v);
};

export type StudentChoice = { id: number; full_name: string | null; email: string | null; college: string | null; country_code: string | null; whatsapp_number: string | null; already_registered: boolean };

export async function searchStudents(q: string, episodeId: number | null, actor: SessionAdmin): Promise<StudentChoice[]> {
  requireSuperAdmin(actor);
  const text = String(q ?? "").trim();
  if (text.length > 150) throw new HttpError(400, "Please use a search up to 150 characters.");
  const pat = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  return db.$queryRaw<StudentChoice[]>`SELECT s.id, s.full_name, s.email, s.college, s.country_code, s.whatsapp_number,
      EXISTS (SELECT 1 FROM osf.episode_registrations er WHERE er.student_id = s.id AND er.episode_id = ${episodeId}::integer) AS already_registered
    FROM osf.students s
    WHERE ${pat} = '%%' OR s.full_name ILIKE ${pat} OR s.email ILIKE ${pat} OR CONCAT(s.country_code, s.whatsapp_number) ILIKE ${pat}
    ORDER BY LOWER(s.full_name), s.id LIMIT 20`;
}

export async function addParticipant(
  episodeId: number,
  b: { student_id?: number | string; full_name?: string; email?: string; participant_id?: string },
  actor: SessionAdmin, meta: Meta = {}, now = Date.now(),
) {
  requireSuperAdmin(actor);
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM osf.episodes WHERE id = ${episodeId} FOR UPDATE`;
    if (!rows.length) throw new HttpError(404, "Event not found.");
    const episode = await tx.osfEpisodes.findUniqueOrThrow({ where: { id: episodeId } });
    const participant = b.participant_id ? await tx.osfAttendanceParticipants.findFirst({ where: { episode_id: episodeId, id: String(b.participant_id), duplicate_of: null } }) : null;
    if (b.participant_id && !participant) throw new HttpError(404, "That Zoom participant is no longer waiting for review. Refresh the page.");
    if (participant?.registration_id) throw new HttpError(409, "That Zoom participant is already linked to an attendee.");

    let student: { id: number; full_name: string | null; email: string | null } | null;
    if (b.student_id) {
      student = await tx.osfStudents.findUnique({ where: { id: intId(b.student_id, "contact") }, select: { id: true, full_name: true, email: true } });
      if (!student) throw new HttpError(404, "Contact not found.");
    } else {
      const name = String(b.full_name || participant?.name || "").trim();
      const email = String(b.email || participant?.email || "").trim().toLowerCase();
      if (!name || name.length > 120) throw new HttpError(400, "Enter the participant's name (up to 120 characters).");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, "A valid email is needed to create a new contact.");
      student = (await tx.$queryRaw<{ id: number; full_name: string | null; email: string | null }[]>`SELECT id, full_name, email FROM osf.students WHERE LOWER(TRIM(email)) = ${email} ORDER BY id LIMIT 1`)[0]
        ?? (await tx.osfStudents.create({ data: { full_name: name, email }, select: { id: true, full_name: true, email: true } }));
    }

    let registration = await tx.osfEpisodeRegistrations.findFirst({ where: { episode_id: episodeId, student_id: student.id }, orderBy: { id: "asc" }, select: { id: true } });
    const created = !registration;
    if (!registration) registration = await tx.osfEpisodeRegistrations.create({ data: { student_id: student.id, episode_id: episodeId }, select: { id: true } });
    else if (!participant) throw new HttpError(409, `${student.full_name} is already registered for this event.`);

    // An upcoming online event with a Zoom meeting: Zoom registers them and sends the join link, as for a normal registration.
    const end = eventEnd({ event_date: episode.event_date ? episode.event_date.toISOString().slice(0, 10) : "", event_time: episode.event_time });
    const zoomQueued = created && !participant && (end ?? 0) > now && episode.event_mode === "Online" && Boolean(episode.zoom_meeting_id);
    if (zoomQueued) await enqueueZoomRegistrations(tx, episodeId);
    if (participant) {
      await tx.osfAttendanceParticipants.update({ where: { id: participant.id }, data: { registration_id: registration.id, match_method: "manual" } });
      await tx.osfAttendanceAudit.create({ data: { episode_id: episodeId, registration_id: registration.id, action: "manual_match", detail: `${participant.id} (added as participant) (by ${actor.name})` } });
    }
    await audit(tx, { actorId: actor.id, action: "event.participant_added", entity: "event_registration", entityId: String(registration.id), after: { episodeId, created }, ...meta });
    const message = participant ? `${student.full_name} added and their Zoom session linked.` : zoomQueued ? `${student.full_name} added. Zoom will email them the join link.` : `${student.full_name} added to this event.`;
    return { registration_id: registration.id, student_id: student.id, created, zoom_queued: zoomQueued, message };
  });
}
