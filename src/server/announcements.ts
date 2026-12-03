import "server-only";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { announcementSchema } from "@/lib/validation/announcement";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { pushNudges } from "./member-push";
import { parseOrThrow } from "./validate";

// Announcements (canvas 53, DC-088): a Super Admin tells students about a new role or skill. Delivery writes one nudge per student (the bell and Notifications page already show those);
// the push goes through the existing nudge push. "Who gets it" = registered students whose target role is the role, or needs the skill.
type Meta = { ip?: string | null; userAgent?: string | null };
export type AnnouncementType = "NEW_ROLE" | "NEW_SKILL";
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can send announcements");
};

/** Roles and skills to choose from (active ones only). */
export async function subjectOptions() {
  const [roles, skills] = await Promise.all([
    db.ontRole.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.ontSkill.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { code: true, name: true } }),
  ]);
  return { roles: roles.map((r) => ({ id: r.id, name: r.name })), skills: skills.map((s) => ({ id: s.code, name: s.name })) };
}

/** Member ids who would get it: registered, not removed, with a student record whose target role is the role (or whose target role needs the skill). */
export async function audienceOf(type: AnnouncementType, subjectId: string): Promise<string[]> {
  const targetRole = type === "NEW_ROLE" ? { id: subjectId } : { skills: { some: { skillCode: subjectId } } };
  const students = await db.student.findMany({ where: { targetRole: { is: targetRole } }, select: { id: true } });
  if (students.length === 0) return [];
  const rows = await db.member.findMany({ where: { status: { not: "DEACTIVATED" }, registeredAt: { not: null }, studentId: { in: students.map((x) => x.id) } }, select: { id: true } });
  return rows.map((r) => r.id);
}

export async function audienceCount(type: AnnouncementType, subjectId: string): Promise<number> {
  return (await audienceOf(type, subjectId)).length;
}

async function nameOf(type: AnnouncementType, subjectId: string): Promise<string> {
  const n = type === "NEW_ROLE" ? (await db.ontRole.findFirst({ where: { id: subjectId, isActive: true }, select: { name: true } }))?.name : (await db.ontSkill.findFirst({ where: { code: subjectId, isActive: true }, select: { name: true } }))?.name;
  if (!n) throw new HttpError(400, "Choose a role or skill from the list.");
  return n;
}

/** Delivers one announcement now: a nudge per student, then marks it sent. Safe to call twice (a student never gets it twice). */
export async function deliverAnnouncement(id: string, deps: { now?: Date; push?: () => Promise<unknown> } = {}): Promise<{ delivered: number }> {
  const a = await db.announcement.findUnique({ where: { id } });
  if (!a || a.sentAt) return { delivered: a?.deliveredCount ?? 0 };
  const now = deps.now ?? new Date();
  const members = await audienceOf(a.type as AnnouncementType, a.subjectId);
  const title = a.type === "NEW_ROLE" ? `New role: ${a.subjectName}` : `New skill: ${a.subjectName}`;
  if (members.length) {
    await db.nudge.createMany({
      data: members.map((memberId) => ({ memberId, kind: "ANNOUNCEMENT", key: `announcement:${a.id}`, title, body: a.message, href: "/student/career-plan", meta: { announcementId: a.id, banner: a.showBanner }, pushedAt: a.sendPush ? null : now })),
      skipDuplicates: true,
    });
  }
  const delivered = await db.nudge.count({ where: { key: `announcement:${a.id}` } });
  await db.announcement.update({ where: { id }, data: { sentAt: now, deliveredCount: delivered } });
  if (a.sendPush && members.length) await (deps.push ?? pushNudges)().catch(() => undefined); // a push problem must not undo the delivery
  return { delivered };
}

export async function createAnnouncement(actor: SessionAdmin, input: unknown, meta: Meta = {}, now = new Date()) {
  requireSuper(actor);
  const v = parseOrThrow(announcementSchema, input);
  if (v.mode === "schedule" && v.scheduledFor! < todayInIndia(now)) throw new HttpError(400, "Choose today or a later date.");
  const subjectName = await nameOf(v.type, v.subjectId);
  const row = await db.$transaction(async (tx) => {
    const r = await tx.announcement.create({ data: { type: v.type, subjectId: v.subjectId, subjectName, message: v.message, showBanner: v.showBanner, sendPush: v.sendPush, scheduledFor: v.mode === "schedule" ? new Date(`${v.scheduledFor}T00:00:00Z`) : null, createdBy: actor.id } });
    await audit(tx, { actorId: actor.id, action: "announcement.create", entity: "announcement", entityId: r.id, after: { type: v.type, subject: subjectName, mode: v.mode }, ...meta });
    return r;
  });
  const delivered = v.mode === "now" ? (await deliverAnnouncement(row.id)).delivered : null;
  return { id: row.id, delivered };
}

/** Daily job: sends the scheduled announcements whose date has come. */
export async function sendDueAnnouncements(now = new Date()): Promise<{ sent: number }> {
  const due = await db.announcement.findMany({ where: { sentAt: null, scheduledFor: { lte: new Date(`${todayInIndia(now)}T00:00:00Z`) } }, select: { id: true } });
  for (const a of due) await deliverAnnouncement(a.id, { now });
  return { sent: due.length };
}

export async function listAnnouncements(actor: SessionAdmin, limit = 20) {
  requireSuper(actor);
  return db.announcement.findMany({ orderBy: { createdAt: "desc" }, take: limit });
}

/** The newest open banner announcement for a student's My record page (the "Also show a banner" box). */
export async function bannerFor(memberId: string): Promise<{ id: string; title: string; body: string } | null> {
  const rows = await db.nudge.findMany({ where: { memberId, kind: "ANNOUNCEMENT", dismissedAt: null }, orderBy: { createdAt: "desc" }, take: 5 });
  const r = rows.find((x) => (x.meta as { banner?: boolean } | null)?.banner);
  return r ? { id: r.id, title: r.title, body: r.body } : null;
}
