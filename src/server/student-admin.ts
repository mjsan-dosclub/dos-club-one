import "server-only";
import { db } from "@/lib/db";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { attendanceFor, termSessions } from "./college-attendance";
import { HttpError } from "./http";
import { passportStatusOf } from "./passport";
import { bulkSoftDelete, bulkUpdateStatus, getStudent, updateStudent } from "./students";

// Super Admin student views and actions (boards 102, 103; DC-215, DC-216, DC-220). Every view and every action is logged.
type Meta = { ip?: string; userAgent?: string | null };
const CODE = /^DOS-\d{4}-\d{5}$/;
const UUID = /^[0-9a-f-]{36}$/i;
export const isStudentCode = (v: string) => CODE.test(v);

const dmy = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : null);
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4] ?? "th"} year`;

const include = { chapter: { select: { id: true, name: true, kind: true, startsOn: true, endsOn: true } }, degree: { select: { name: true } }, department: { select: { name: true } }, status: { select: { name: true, color: true } } } as const;

async function find(codeOrId: string) {
  const where = CODE.test(codeOrId) ? { studentCode: codeOrId } : UUID.test(codeOrId) ? { id: codeOrId } : null;
  if (!where) return null;
  const s = await db.student.findFirst({ where: { ...where, deletedAt: null }, include });
  return s;
}

/** What the student did: sessions held in their chapter's term, certificates, skills. Null where there is no sign-in record yet. */
async function facts(s: NonNullable<Awaited<ReturnType<typeof find>>>) {
  const member = await db.member.findUnique({ where: { studentId: s.id }, include: { passport: true, chapter: true } });
  if (!member) return { member: null, attended: null, held: null, lastAttended: null, certificates: 0, skills: 0 };
  const sessions = await termSessions({ startsOn: s.chapter.startsOn });
  const held = sessions.filter((x) => x.kind === "held");
  const att = (await attendanceFor([{ id: member.id, email: member.email }], sessions)).get(member.id);
  const present = held.filter((x) => att?.get(x.id)?.status === "present");
  const certificates = await db.certificate.count({ where: { memberId: member.id, kind: "PARTICIPATION", status: "ISSUED" } });
  const skills = await db.studentSkill.count({ where: { studentId: s.id, skill: { isActive: true }, OR: [{ selfLevel: { gt: 0 } }, { verifiedLevel: { not: null } }] } });
  return { member, attended: present.length, held: held.length, lastAttended: present[0] ? present[0].date : null, certificates, skills };
}

async function logView(actor: SessionAdmin, id: string, meta: Meta, kind: "profile" | "preview") {
  await audit(db, { actorId: actor.id, action: "student.view", entity: "student", entityId: id, after: { kind }, ip: meta.ip, userAgent: meta.userAgent });
}

export type StudentPreviewData = Awaited<ReturnType<typeof getStudentPreview>>;
/** The right-hand panel on a chapter's Students list (board 103 A). */
export async function getStudentPreview(studentId: string, actor: SessionAdmin, meta: Meta = {}) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can open this");
  const s = await find(studentId);
  if (!s) return null;
  const f = await facts(s);
  await logView(actor, s.id, meta, "preview");
  return { id: s.id, code: s.studentCode, name: s.fullName, email: s.email, phone: s.phone, status: s.status.name, statusColor: s.status.color, chapterId: s.chapter.id, chapter: s.chapter.name, department: s.department.name, graduationYear: s.graduationYear, attended: f.attended == null ? null : `${f.attended} of ${f.held}`, certificates: f.member ? f.certificates : null };
}

const ACCOUNT = { INVITED: "Invited", ACTIVE: "Active", DEACTIVATED: "Deactivated" } as const;
const PASSPORT = { active: "Valid", expired: "Expired", deactivated: "Deactivated" } as const;
const ACTIVITY: Record<string, string> = { "student.update": "Details edited by Super Admin", "student.status_change": "Status changed", "student.soft_delete": "Moved to the Recycle bin", "student.restore": "Restored from the Recycle bin", "student.signin_deactivate": "Sign-in deactivated", "student.signin_reactivate": "Sign-in reactivated", "college.deactivate": "Sign-in deactivated by the chapter admin", "college.reactivate": "Sign-in reactivated by the chapter admin" };

export type StudentProfileData = NonNullable<Awaited<ReturnType<typeof getStudentProfile>>>;
/** The full profile page (board 103 B). The address is the student code. */
export async function getStudentProfile(code: string, actor: SessionAdmin, meta: Meta = {}) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can open this");
  const s = await find(code);
  if (!s) return null;
  const f = await facts(s);
  const m = f.member;
  const logs = await db.auditLog.findMany({ where: { entityId: { in: [s.id, ...(m ? [m.id] : [])] }, action: { in: Object.keys(ACTIVITY) } }, orderBy: { createdAt: "desc" }, take: 8 });
  const activity = [
    ...logs.map((l) => ({ at: l.createdAt, text: ACTIVITY[l.action]! })),
    { at: s.createdAt, text: `Added to ${s.chapter.name}` },
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).map((a) => ({ date: dmy(a.at)!, text: a.text }));
  if (f.lastAttended) activity.unshift({ date: dmy(`${f.lastAttended}T00:00:00Z`)!, text: "Last attended a session" });
  await logView(actor, s.id, meta, "profile");
  return {
    id: s.id, code: s.studentCode, name: s.fullName, email: s.email, signInEmail: m?.email ?? null, phone: s.phone, version: s.version,
    status: s.status.name, statusColor: s.status.color, statusId: s.statusId,
    chapterId: s.chapter.id, chapter: s.chapter.name,
    departmentId: s.departmentId, department: s.department.name, degreeId: s.degreeId, degree: s.degree.name,
    yearOfStudy: s.yearOfStudy ? ordinal(s.yearOfStudy) : null, graduationYear: s.graduationYear, linkedin: s.linkedinUrl, github: s.githubUrl,
    account: m ? { state: ACCOUNT[m.status], status: m.status, deactivatedAt: m.deactivatedAt?.toISOString() ?? null, canReactivate: m.status === "DEACTIVATED" && !!m.activatedAt && !!m.deactivatedAt && Date.now() - m.deactivatedAt.getTime() <= 30 * 86_400_000 } : null,
    joined: dmy(m?.createdAt ?? s.createdAt)!, termEnds: s.chapter.kind === "COLLEGE" ? dmy(s.chapter.endsOn) : null,
    howJoined: s.chapter.kind === "COLLEGE" ? "Added by the chapter" : "Joined on their own",
    attended: f.attended == null ? null : { n: f.attended, of: f.held!, percent: f.held ? Math.round((f.attended / f.held) * 100) : null }, certificates: m ? f.certificates : null, lastAttended: f.lastAttended ? dmy(`${f.lastAttended}T00:00:00Z`) : null,
    skills: m ? f.skills : null, passportId: m?.passport?.passportId ?? null, passportStatus: m?.passport ? PASSPORT[passportStatusOf({ status: m.status, expiresOn: m.expiresOn, chapter: m.chapter })] : null,
    activity,
  };
}

const text = (v: unknown) => String(v ?? "").trim();

export async function editStudentDetails(id: string, raw: Record<string, unknown>, actor: SessionAdmin, meta: Meta) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can do this");
  const cur = await getStudent(id, actor);
  const fields: Record<string, string> = {};
  if (!text(raw.linkedinUrl)) fields.linkedinUrl = "LinkedIn is required";
  if (!text(raw.githubUrl)) fields.githubUrl = "GitHub is required";
  if (Object.keys(fields).length) throw new HttpError(422, "LinkedIn and GitHub are required.", { fields });
  const next = { fullName: text(raw.fullName), email: text(raw.email), phone: text(raw.phone), departmentId: text(raw.departmentId), degreeId: text(raw.degreeId), graduationYear: text(raw.graduationYear), linkedinUrl: text(raw.linkedinUrl), githubUrl: text(raw.githubUrl) };
  await updateStudent(id, { gender: cur.gender, dateOfBirth: cur.dateOfBirth, chapterId: cur.chapterId, yearOfStudy: cur.yearOfStudy, statusId: cur.statusId, city: cur.city, state: cur.state, notes: cur.notes, targetRoleId: cur.targetRoleId, ...next }, cur.version, actor, meta);
}

export async function changeStudentStatus(id: string, statusId: string, reason: string, actor: SessionAdmin, meta: Meta) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can do this");
  if (!statusId) throw new HttpError(400, "Choose a status");
  await bulkUpdateStatus({ mode: "ids", ids: [id] }, statusId, reason || undefined, actor, meta);
}

export async function moveStudentToRecycleBin(id: string, reason: string, actor: SessionAdmin, meta: Meta) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can do this");
  await bulkSoftDelete({ mode: "ids", ids: [id] }, undefined, actor, meta, reason);
}

export const DEACTIVATE_WORDS = "DEACTIVATE 1";
export async function deactivateSignIn(id: string, typed: string, actor: SessionAdmin, meta: Meta) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can do this");
  if (typed.trim() !== DEACTIVATE_WORDS) throw new HttpError(422, `Type ${DEACTIVATE_WORDS} to confirm.`);
  const m = await db.member.findUnique({ where: { studentId: id } });
  if (!m) throw new HttpError(404, "This student has no sign-in account yet.");
  if (m.status === "DEACTIVATED") throw new HttpError(409, "Sign-in is already deactivated.");
  await db.$transaction(async (tx) => {
    await tx.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED", deactivatedAt: new Date() } }); // certificates and Passport stay
    await tx.invite.deleteMany({ where: { memberId: m.id } });
    await tx.memberSession.deleteMany({ where: { memberId: m.id } });
    await audit(tx, { actorId: actor.id, action: "student.signin_deactivate", entity: "student", entityId: id, before: { account: m.status }, after: { account: "DEACTIVATED" }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** The 30-day undo of a deactivation. */
export async function reactivateSignIn(id: string, actor: SessionAdmin, meta: Meta) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can do this");
  const m = await db.member.findUnique({ where: { studentId: id } });
  if (!m || m.status !== "DEACTIVATED") throw new HttpError(409, "Sign-in is not deactivated.");
  if (!m.deactivatedAt || !m.activatedAt || Date.now() - m.deactivatedAt.getTime() > 30 * 86_400_000) throw new HttpError(409, "The 30 days to undo have passed.");
  await db.$transaction(async (tx) => {
    await tx.member.update({ where: { id: m.id }, data: { status: "ACTIVE", deactivatedAt: null } });
    await audit(tx, { actorId: actor.id, action: "student.signin_reactivate", entity: "student", entityId: id, before: { account: "DEACTIVATED" }, after: { account: "ACTIVE" }, ip: meta.ip, userAgent: meta.userAgent });
  });
}
