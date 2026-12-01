import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { chapterStatus, termEnd, todayInIndia, type ChapterStatus } from "@/lib/chapter";
import { createChapterSchema } from "@/lib/validation/chapter";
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
  adminName: string | null;
  adminEmail: string | null;
  paymentRef: string | null;
};

/** Seats used = members of the chapter who are not deactivated. A member with no chapter belongs to the common chapter. */
async function seatsUsedByChapter(): Promise<Map<string, number>> {
  const rows = await db.member.groupBy({ by: ["chapterId"], where: { status: { not: "DEACTIVATED" } }, _count: { _all: true } });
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
    status: chapterStatus({ kind: c.kind, startsOn, endsOn, seats: c.seats }, today),
    adminName: c.adminName, adminEmail: c.adminEmail, paymentRef: c.paymentRef,
  };
}

/** Chapters list (canvas 39): college chapters newest first, the common DOS Club chapter last. */
export async function listChapters(actor: SessionAdmin, today = todayInIndia()): Promise<ChapterRow[]> {
  requireSuperAdmin(actor);
  const [chapters, used] = await Promise.all([db.chapter.findMany({ orderBy: [{ kind: "asc" }, { startsOn: "desc" }, { name: "asc" }] }), seatsUsedByChapter()]);
  const rows = chapters.map((c) => toRow(c, used, today));
  return [...rows.filter((r) => r.kind === "COLLEGE"), ...rows.filter((r) => r.kind === "COMMON")];
}

export async function getChapter(id: string, actor: SessionAdmin, today = todayInIndia()): Promise<ChapterRow | null> {
  requireSuperAdmin(actor);
  const c = await db.chapter.findUnique({ where: { id } });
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
        paymentRef: d.paymentRef, adminName: d.adminName, adminEmail: d.adminEmail, extraEmail: d.extraEmail ?? null, createdBy: actor.id,
      },
    });
    const admin = await tx.adminUser.create({ data: { email: d.adminEmail, name: d.adminName, role: "COLLEGE_ADMIN", passwordHash, mustChangePassword: true } });
    await tx.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: chapter.id } });
    await audit(tx, {
      actorId: actor.id, action: "chapter.create", entity: "chapter", entityId: chapter.id,
      after: { name: d.collegeName, seats: d.seats, startsOn: d.startsOn, endsOn, paymentRef: d.paymentRef, collegeAdminId: admin.id },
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
