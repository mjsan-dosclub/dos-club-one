import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { filterChapters } from "@/lib/chapter-list";
import { toCsv } from "@/lib/csv-export";
import { chapterStatus, liveMember, termEnd, todayInIndia, type ChapterStatus } from "@/lib/chapter";
import { createChapterSchema, updateChapterSchema, updateCommonChapterSchema } from "@/lib/validation/chapter";
import { audit } from "./audit";
import { hashPassword } from "./auth/password";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

type Meta = { ip?: string; userAgent?: string | null };

function requireSuperAdmin(actor: SessionAdmin) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage chapters");
}

const day = (d: Date) => d.toISOString().slice(0, 10);

export type ChapterRow = {
  id: string;
  kind: "COLLEGE" | "COMMON";
  name: string;
  seats: number | null;
  seatsUsed: number;
  startsOn: string;
  endsOn: string;
  status: ChapterStatus;
  suspended: boolean;
  website: string | null;
  extraEmail: string | null;
  adminName: string | null;
  adminEmail: string | null;
  paymentRef: string | null;
  complimentary: boolean;
};

/** Seats used = members of the chapter who are not deactivated. A member with no chapter belongs to the common chapter. */
async function seatsUsedByChapter(): Promise<Map<string, number>> {
  const rows = await db.member.groupBy({ by: ["chapterId"], where: liveMember(todayInIndia()), _count: { _all: true } });
  const m = new Map<string, number>();
  for (const r of rows) {
    const key = r.chapterId ?? "common";
    m.set(key, (m.get(key) ?? 0) + r._count._all);
  }
  return m;
}

function toRow(c: Awaited<ReturnType<typeof db.chapter.findMany>>[number], used: Map<string, number>, today: string): ChapterRow {
  const startsOn = day(c.startsOn);
  const endsOn = day(c.endsOn);
  return {
    id: c.id, kind: c.kind, name: c.name, seats: c.seats, seatsUsed: used.get(c.id) ?? 0, startsOn, endsOn,
    status: chapterStatus({ kind: c.kind, startsOn, endsOn, seats: c.seats, suspended: !!c.suspendedAt, accessUntil: c.accessUntil ? day(c.accessUntil) : null }, today),
    suspended: !!c.suspendedAt, website: c.website, extraEmail: c.extraEmail,
    adminName: c.adminName, adminEmail: c.adminEmail, paymentRef: c.paymentRef, complimentary: c.complimentary,
  };
}

/** Chapters list (canvas 39): college chapters newest first, the common DOS Club chapter last. */
export async function listChapters(actor: SessionAdmin, today = todayInIndia()): Promise<ChapterRow[]> {
  requireSuperAdmin(actor);
  const [chapters, used] = await Promise.all([db.chapter.findMany({ where: { deletedAt: null }, orderBy: [{ kind: "asc" }, { startsOn: "desc" }, { name: "asc" }] }), seatsUsedByChapter()]);
  const rows = chapters.map((c) => toRow(c, used, today));
  return [...rows.filter((r) => r.kind === "COLLEGE"), ...rows.filter((r) => r.kind === "COMMON")];
}

export async function getChapter(id: string, actor: SessionAdmin, today = todayInIndia()): Promise<ChapterRow | null> {
  requireSuperAdmin(actor);
  const c = await db.chapter.findFirst({ where: { id, deletedAt: null } });
  return c ? toRow(c, await seatsUsedByChapter(), today) : null;
}

function oneTimePassword() {
  return randomBytes(12).toString("base64url"); // 16 characters, shown once to the Super Admin
}

/**
 * Super Admin creates a college chapter (seats paid offline) and its College admin account in one step. The term ends 52 weeks
 * after the start date. The account gets a one-time password that is shown once; the Super Admin sends the credentials
 * personally (DC-015) and the admin must choose their own password at first sign-in. The password is never stored or logged.
 */
export async function createChapter(raw: unknown, actor: SessionAdmin, meta: Meta) {
  requireSuperAdmin(actor);
  const d = createChapterSchema.parse(raw);
  if (await db.adminUser.findUnique({ where: { email: d.adminEmail } })) throw new HttpError(409, "An admin with this email already exists", { fields: { adminEmail: "Already exists" } });
  const password = oneTimePassword();
  const passwordHash = await hashPassword(password);
  const endsOn = termEnd(d.startsOn);
  const result = await db.$transaction(async (tx) => {
    const chapter = await tx.chapter.create({
      data: {
        kind: "COLLEGE", name: d.collegeName, website: d.website ?? null, seats: d.seats, startsOn: new Date(`${d.startsOn}T00:00:00Z`), endsOn: new Date(`${endsOn}T00:00:00Z`),
        paymentRef: d.paymentRef, complimentary: d.complimentary, adminName: d.adminName, adminEmail: d.adminEmail, extraEmail: d.extraEmail ?? null, createdBy: actor.id,
      },
    });
    const admin = await tx.adminUser.create({ data: { email: d.adminEmail, name: d.adminName, role: "COLLEGE_ADMIN", passwordHash, mustChangePassword: true } });
    await tx.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: chapter.id } });
    await audit(tx, {
      actorId: actor.id, action: "chapter.create", entity: "chapter", entityId: chapter.id,
      after: { name: d.collegeName, seats: d.seats, startsOn: d.startsOn, endsOn, paymentRef: d.paymentRef, complimentary: d.complimentary, collegeAdminId: admin.id },
      ip: meta.ip, userAgent: meta.userAgent,
    });
    return { chapterId: chapter.id, adminId: admin.id };
  });
  return { ...result, oneTimePassword: password };
}

/**
 * A college admin lost or never saw their one-time password. Super Admin issues a new one: it is shown once and never stored readable,
 * the admin must choose their own at next sign-in, their sessions end and a lock is cleared. Their authenticator stays as it is.
 */
export async function resetCollegeAdminPassword(chapterId: string, actor: SessionAdmin, meta: Meta) {
  requireSuperAdmin(actor);
  const link = await db.chapterAdmin.findFirst({ where: { chapterId, chapter: { kind: "COLLEGE" } }, include: { adminUser: true } });
  if (!link) throw new HttpError(404, "This chapter has no college admin account");
  const password = oneTimePassword();
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    await tx.adminUser.update({ where: { id: link.adminUserId }, data: { passwordHash, mustChangePassword: true, failedAttempts: 0, lockedUntil: null } });
    await tx.session.deleteMany({ where: { adminId: link.adminUserId } });
    await audit(tx, { actorId: actor.id, action: "chapter.admin_password_reset", entity: "chapter", entityId: chapterId, after: { collegeAdminId: link.adminUserId }, ip: meta.ip, userAgent: meta.userAgent });
  });
  return { adminName: link.adminUser.name, adminEmail: link.adminUser.email, oneTimePassword: password };
}


async function collegeChapter(id: string, opts: { deleted?: boolean } = {}) {
  const c = await db.chapter.findFirst({ where: { id, kind: "COLLEGE", deletedAt: opts.deleted ? { not: null } : null } });
  if (!c) throw new HttpError(404, "Chapter not found");
  return c;
}

/** Edit chapter (DC-025). Seats never drop below seats in use; the start date only moves before the chapter starts and the 52-week end follows. */
export async function updateChapter(id: string, raw: unknown, actor: SessionAdmin, meta: Meta, now = new Date()) {
  requireSuperAdmin(actor);
  const c = await collegeChapter(id);
  const d = updateChapterSchema.parse(raw);
  // DC-249: a Super Admin is not held back here. Seats may go below the seats in use, the start date may move after the chapter has started (the 52-week end follows), and the college admin's email may change.
  void now;
  const currentStart = day(c.startsOn);
  let endsOn = day(c.endsOn);
  if (d.startsOn !== currentStart) endsOn = termEnd(d.startsOn);
  const link = d.adminEmail && d.adminEmail !== c.adminEmail ? await db.chapterAdmin.findFirst({ where: { chapterId: id }, select: { adminUserId: true } }) : null;
  if (d.adminEmail && d.adminEmail !== c.adminEmail) {
    const taken = await db.adminUser.findFirst({ where: { email: { equals: d.adminEmail, mode: "insensitive" }, ...(link ? { id: { not: link.adminUserId } } : {}) }, select: { id: true } });
    if (taken) throw new HttpError(409, "An admin with this email already exists", { fields: { adminEmail: "Already exists" } });
  }
  const before = { name: c.name, website: c.website, seats: c.seats, startsOn: currentStart, paymentRef: c.paymentRef, complimentary: c.complimentary, adminName: c.adminName, adminEmail: c.adminEmail, extraEmail: c.extraEmail };
  const after = { name: d.collegeName, website: d.website ?? null, seats: d.seats, startsOn: d.startsOn, paymentRef: d.paymentRef, complimentary: d.complimentary, adminName: d.adminName, adminEmail: d.adminEmail ?? c.adminEmail, extraEmail: d.extraEmail ?? null };
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { name: after.name, website: after.website, seats: after.seats, startsOn: new Date(`${d.startsOn}T00:00:00Z`), endsOn: new Date(`${endsOn}T00:00:00Z`), paymentRef: after.paymentRef, complimentary: after.complimentary, adminName: after.adminName, adminEmail: after.adminEmail, extraEmail: after.extraEmail } });
    if (link) await tx.adminUser.update({ where: { id: link.adminUserId }, data: { email: d.adminEmail! } });
    if (d.adminName !== c.adminName) await tx.adminUser.updateMany({ where: { chapterAdmin: { chapterId: id } }, data: { name: d.adminName } });
    await audit(tx, { actorId: actor.id, action: "chapter.update", entity: "chapter", entityId: id, before, after: { ...after, endsOn }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** DC-146: the DOS Club chapter stays undeletable and fixed; a Super Admin may change only the address that receives its notices. */
export async function updateCommonChapterEmail(raw: unknown, actor: SessionAdmin, meta: Meta) {
  requireSuperAdmin(actor);
  const c = await db.chapter.findFirst({ where: { id: "common", kind: "COMMON", deletedAt: null } });
  if (!c) throw new HttpError(404, "Chapter not found");
  const d = updateCommonChapterSchema.parse(raw);
  const after = { extraEmail: d.extraEmail ?? null };
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id: c.id }, data: after });
    await audit(tx, { actorId: actor.id, action: "chapter.update", entity: "chapter", entityId: c.id, before: { extraEmail: c.extraEmail }, after, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** Suspend: its students are blocked on their next request and its college admin can only look (DC-025). The common chapter cannot be suspended. */
export async function suspendChapter(id: string, actor: SessionAdmin, meta: Meta) {
  requireSuperAdmin(actor);
  const c = await collegeChapter(id);
  if (c.suspendedAt) throw new HttpError(409, "This chapter is already suspended.");
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { suspendedAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: "chapter.suspend", entity: "chapter", entityId: id, ip: meta.ip, userAgent: meta.userAgent });
  });
}

export async function reactivateChapter(id: string, actor: SessionAdmin, meta: Meta) {
  requireSuperAdmin(actor);
  const c = await collegeChapter(id);
  if (!c.suspendedAt) throw new HttpError(409, "This chapter is not suspended.");
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { suspendedAt: null } });
    await audit(tx, { actorId: actor.id, action: "chapter.reactivate", entity: "chapter", entityId: id, ip: meta.ip, userAgent: meta.userAgent });
  });
}

/** Delete into the Recycle bin (soft delete, DC-250: students may remain); its college admin is deactivated until restored. Never permanent from the app. */
export async function deleteChapter(id: string, actor: SessionAdmin, meta: Meta) {
  requireSuperAdmin(actor);
  const c = await collegeChapter(id);
  // DC-250: a Super Admin may delete a chapter that still has students. It goes to the Recycle bin (soft delete); the members and student records stay as they are and are counted in the audit entry.
  const inUse = await db.member.count({ where: { chapterId: c.id, status: { not: "DEACTIVATED" } } });
  const mapped = await db.student.count({ where: { chapterId: c.id } });
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { deletedAt: new Date() } });
    const admins = await tx.chapterAdmin.findMany({ where: { chapterId: id }, select: { adminUserId: true } });
    await tx.adminUser.updateMany({ where: { id: { in: admins.map((a) => a.adminUserId) } }, data: { isActive: false } });
    await tx.session.deleteMany({ where: { adminId: { in: admins.map((a) => a.adminUserId) } } });
    await audit(tx, { actorId: actor.id, action: "chapter.delete", entity: "chapter", entityId: id, before: { name: c.name, studentsInUse: inUse, studentRecords: mapped }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

export async function restoreChapter(id: string, actor: SessionAdmin, meta: Meta) {
  requireSuperAdmin(actor);
  const c = await collegeChapter(id, { deleted: true });
  await db.$transaction(async (tx) => {
    await tx.chapter.update({ where: { id }, data: { deletedAt: null } });
    await tx.adminUser.updateMany({ where: { chapterAdmin: { chapterId: id } }, data: { isActive: true } });
    await audit(tx, { actorId: actor.id, action: "chapter.restore", entity: "chapter", entityId: id, after: { name: c.name }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

export async function listDeletedChapters(actor: SessionAdmin): Promise<{ id: string; name: string; deletedAt: string }[]> {
  requireSuperAdmin(actor);
  const rows = await db.chapter.findMany({ where: { kind: "COLLEGE", deletedAt: { not: null } }, orderBy: { deletedAt: "desc" } });
  return rows.map((c) => ({ id: c.id, name: c.name, deletedAt: c.deletedAt!.toISOString() }));
}

/** The chapters list as CSV, with the same search and status filter as the screen. */
export async function chaptersCsv(actor: SessionAdmin, q: { search?: string; status?: string; sort?: string } = {}): Promise<string> {
  const rows = filterChapters(await listChapters(actor), q);
  return toCsv(["Chapter", "Type", "Seats", "Seats used", "Starts", "Ends", "Status", "College admin", "Admin email", "Payment reference"],
    rows.map((c) => [c.name, c.kind === "COMMON" ? "Common" : "College", c.seats, c.seatsUsed, c.kind === "COLLEGE" ? c.startsOn : "", c.kind === "COLLEGE" ? c.endsOn : "", c.status.kind, c.adminName, c.adminEmail, c.paymentRef]));
}
