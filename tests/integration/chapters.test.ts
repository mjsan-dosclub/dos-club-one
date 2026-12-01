import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { createChapter, getChapter, listChapters, resetCollegeAdminPassword } from "@/server/chapters";
import { createChapterSchema } from "@/lib/validation/chapter";
import { verifyPassword } from "@/server/auth/password";
import { createSession } from "@/server/auth/session";
import { normaliseEmail } from "@/server/identity/resolve";
import { HttpError } from "@/server/http";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const input = (o: Record<string, unknown> = {}) => ({ collegeName: "Sample College of Engineering", website: "https://college.example.test", seats: "75", startsOn: "2027-01-01", adminName: "Dr. Sample", adminEmail: "Dr.Sample@College.example.test", extraEmail: "training@college.example.test", paymentRef: "NEFT-4411", ...o });
const meta = { ip: "127.0.0.1", userAgent: "test" };

beforeEach(async () => {
  await resetData();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
});

describe("create chapter form rules (canvas 40)", () => {
  it("CH12 accepts the form as drawn; seats and dates come in as text from the form", () => {
    const r = createChapterSchema.safeParse(input());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toMatchObject({ seats: 75, startsOn: "2027-01-01", adminEmail: "dr.sample@college.example.test" });
  });
  it("CH13 optional fields may be blank; required fields may not", () => {
    expect(createChapterSchema.safeParse(input({ website: "", extraEmail: "" })).success).toBe(true);
    for (const f of ["collegeName", "seats", "startsOn", "adminName", "adminEmail", "paymentRef"]) expect(createChapterSchema.safeParse(input({ [f]: "" })).success, f).toBe(false);
  });
  it("CH14 rejects bad seats, impossible dates, bad emails and non-web addresses", () => {
    for (const seats of ["0", "-3", "1.5", "abc", "100001"]) expect(createChapterSchema.safeParse(input({ seats })).success, seats).toBe(false);
    for (const startsOn of ["2027-02-30", "2027-13-01", "01/01/2027", "2027-1-1"]) expect(createChapterSchema.safeParse(input({ startsOn })).success, startsOn).toBe(false);
    expect(createChapterSchema.safeParse(input({ adminEmail: "not-an-email" })).success).toBe(false);
    expect(createChapterSchema.safeParse(input({ extraEmail: "nope" })).success).toBe(false);
    for (const website of ["javascript:alert(1)", "ftp://x.test", "college.example.test"]) expect(createChapterSchema.safeParse(input({ website })).success, website).toBe(false);
  });
});

describe("create chapter (Super Admin only)", () => {
  it("CH15 creates the chapter, the 52-week term end, and a College admin account with a one-time password", async () => {
    const { admin } = await makeAdmin("SUPER_ADMIN");
    const r = await createChapter(input(), asSession(admin), meta);
    const ch = await db.chapter.findUniqueOrThrow({ where: { id: r.chapterId } });
    expect(ch).toMatchObject({ kind: "COLLEGE", name: "Sample College of Engineering", seats: 75, paymentRef: "NEFT-4411", adminEmail: "dr.sample@college.example.test", createdBy: admin.id });
    expect(ch.startsOn.toISOString().slice(0, 10)).toBe("2027-01-01");
    expect(ch.endsOn.toISOString().slice(0, 10)).toBe("2027-12-31");
    const ca = await db.adminUser.findUniqueOrThrow({ where: { email: "dr.sample@college.example.test" }, include: { chapterAdmin: true } });
    expect(ca).toMatchObject({ role: "COLLEGE_ADMIN", name: "Dr. Sample", totpEnabled: false, mustChangePassword: true, isActive: true });
    expect(ca.chapterAdmin?.chapterId).toBe(ch.id);
    expect(r.oneTimePassword.length).toBeGreaterThanOrEqual(16);
    expect(await verifyPassword(ca.passwordHash, r.oneTimePassword)).toBe(true);
    expect(ca.passwordHash).not.toContain(r.oneTimePassword);
  });

  it("CH16 only a Super Admin can create a chapter; every other role is refused and nothing is created", async () => {
    for (const role of ["ADMIN", "VIEWER", "COLLEGE_ADMIN"] as const) {
      const { admin } = await makeAdmin(role);
      await expect(createChapter(input(), asSession(admin), meta)).rejects.toMatchObject({ status: 403 });
    }
    expect(await db.chapter.count({ where: { kind: "COLLEGE" } })).toBe(0);
  });

  it("CH17 an admin email that already exists is refused and no chapter is left behind", async () => {
    const { admin } = await makeAdmin("SUPER_ADMIN");
    await makeAdmin("ADMIN", { email: "dr.sample@college.example.test" });
    const err = await createChapter(input(), asSession(admin), meta).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(409);
    expect(await db.chapter.count({ where: { kind: "COLLEGE" } })).toBe(0);
  });

  it("CH18 the audit entry records the chapter and the admin account but never the password", async () => {
    const { admin } = await makeAdmin("SUPER_ADMIN");
    const r = await createChapter(input(), asSession(admin), meta);
    const rows = await db.auditLog.findMany({ where: { action: "chapter.create" } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.actorId).toBe(admin.id);
    expect(rows[0]!.entityId).toBe(r.chapterId);
    expect(JSON.stringify([rows[0]!.before, rows[0]!.after, rows[0]!.reason])).not.toContain(r.oneTimePassword);
    expect(JSON.stringify(rows[0]!.after)).toContain(r.adminId);
  });
});

describe("chapters list (canvas 39)", () => {
  it("CH19 lists chapters with computed status, seats and seats used; the common chapter counts members with no college chapter", async () => {
    const { admin } = await makeAdmin("SUPER_ADMIN");
    const a = await createChapter(input({ startsOn: "2027-01-01" }), asSession(admin), meta);
    const b = await createChapter(input({ collegeName: "Old College", seats: "60", startsOn: "2025-11-15", adminEmail: "old@college.example.test", extraEmail: "" }), asSession(admin), meta);
    const mk = (email: string, status: "ACTIVE" | "INVITED" | "DEACTIVATED", chapterId: string | null) => db.member.create({ data: { name: email, email, emailKey: normaliseEmail(email), status, chapterId } });
    await mk("a1@example.test", "ACTIVE", a.chapterId);
    await mk("a2@example.test", "INVITED", a.chapterId);
    await mk("a3@example.test", "DEACTIVATED", a.chapterId);
    await mk("c1@example.test", "ACTIVE", null);
    await mk("c2@example.test", "ACTIVE", "common");

    const rows = await listChapters(asSession(admin), "2026-11-15");
    const byName = Object.fromEntries(rows.map((r) => [r.name, r]));
    expect(byName["Sample College of Engineering"]).toMatchObject({ seats: 75, seatsUsed: 2, status: { kind: "not_started" }, startsOn: "2027-01-01", endsOn: "2027-12-31" });
    expect(byName["Old College"]).toMatchObject({ seats: 60, seatsUsed: 0, status: { kind: "grace", daysLeft: 6 } }); // ended 14 Nov 2026 + 7 days
    expect(byName["DOS Club common chapter"]).toMatchObject({ kind: "COMMON", seats: null, seatsUsed: 2, status: { kind: "always_on" } });
    expect(rows[rows.length - 1]!.kind).toBe("COMMON"); // the common chapter row is last, as in the canvas
    expect((await getChapter(b.chapterId, asSession(admin), "2026-11-15"))?.name).toBe("Old College");
  });

  it("CH20 only a Super Admin can list or open chapters", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN");
    await expect(listChapters(asSession(admin), "2026-11-15")).rejects.toMatchObject({ status: 403 });
    await expect(getChapter("common", asSession(admin), "2026-11-15")).rejects.toMatchObject({ status: 403 });
  });
});

describe("reset college admin password (Super Admin only)", () => {
  async function chapterWithAdmin() {
    const { admin: sa } = await makeAdmin("SUPER_ADMIN");
    const actor = asSession(sa);
    const created = await createChapter(input(), actor, meta);
    return { sa, actor, created };
  }

  it("CH21 issues a new one-time password: the old password stops working, the new one works once, a new password must be chosen, sessions end", async () => {
    const { actor, created } = await chapterWithAdmin();
    const before = await db.adminUser.findUniqueOrThrow({ where: { id: created.adminId } });
    await db.adminUser.update({ where: { id: created.adminId }, data: { mustChangePassword: false, totpEnabled: true, failedAttempts: 3, lockedUntil: new Date(Date.now() + 600000) } });
    await createSession(created.adminId, { mfaPassed: true });
    const r = await resetCollegeAdminPassword(created.chapterId, actor, meta);
    expect(r.oneTimePassword).not.toBe(created.oneTimePassword);
    expect(r.adminEmail).toBe("dr.sample@college.example.test");
    const after = await db.adminUser.findUniqueOrThrow({ where: { id: created.adminId } });
    expect(await verifyPassword(after.passwordHash, r.oneTimePassword)).toBe(true);
    expect(await verifyPassword(after.passwordHash, created.oneTimePassword)).toBe(false);
    expect(after.passwordHash).not.toBe(before.passwordHash);
    expect(after).toMatchObject({ mustChangePassword: true, failedAttempts: 0, lockedUntil: null, totpEnabled: true }); // the authenticator stays; only the password is reset
    expect(await db.session.count({ where: { adminId: created.adminId } })).toBe(0);
  });

  it("CH22 the audit entry names the chapter and the admin but never holds a password", async () => {
    const { sa, actor, created } = await chapterWithAdmin();
    const r = await resetCollegeAdminPassword(created.chapterId, actor, meta);
    const rows = await db.auditLog.findMany({ where: { action: "chapter.admin_password_reset" } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorId: sa.id, entity: "chapter", entityId: created.chapterId });
    expect(JSON.stringify([rows[0]!.before, rows[0]!.after])).not.toContain(r.oneTimePassword);
    expect(JSON.stringify(rows[0]!.after)).toContain(created.adminId);
  });

  it("CH23 a second reset replaces the first password", async () => {
    const { actor, created } = await chapterWithAdmin();
    const a = await resetCollegeAdminPassword(created.chapterId, actor, meta);
    const b = await resetCollegeAdminPassword(created.chapterId, actor, meta);
    const row = await db.adminUser.findUniqueOrThrow({ where: { id: created.adminId } });
    expect(await verifyPassword(row.passwordHash, b.oneTimePassword)).toBe(true);
    expect(await verifyPassword(row.passwordHash, a.oneTimePassword)).toBe(false);
  });

  it("CH24 only a Super Admin can reset; the common chapter and unknown chapters have no college admin", async () => {
    const { actor, created } = await chapterWithAdmin();
    for (const role of ["ADMIN", "VIEWER", "COLLEGE_ADMIN"] as const) {
      const { admin } = await makeAdmin(role);
      await expect(resetCollegeAdminPassword(created.chapterId, asSession(admin), meta)).rejects.toMatchObject({ status: 403 });
    }
    await expect(resetCollegeAdminPassword("common", actor, meta)).rejects.toMatchObject({ status: 404 });
    await expect(resetCollegeAdminPassword("no-such-chapter", actor, meta)).rejects.toMatchObject({ status: 404 });
  });
});
