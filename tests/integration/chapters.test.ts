import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData, seedMasters } from "../helpers";
import { createChapter, deleteChapter, getChapter, listChapters, listDeletedChapters, reactivateChapter, resetCollegeAdminPassword, restoreChapter, suspendChapter, updateChapter , updateCommonChapterEmail } from "@/server/chapters";
import { passwordLogin } from "@/server/auth/service";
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

describe("edit, suspend, delete and restore a chapter (DC-025)", () => {
  async function created(o: Record<string, unknown> = {}) {
    const { admin: sa } = await makeAdmin("SUPER_ADMIN");
    const actor = asSession(sa);
    const c = await createChapter(input(o), actor, meta);
    return { sa, actor, c };
  }
  const edit = (o: Record<string, unknown> = {}) => ({ collegeName: "Renamed College", website: "https://new.example.test", seats: "90", startsOn: "2027-02-01", adminName: "Dr. Renamed", extraEmail: "", paymentRef: "NEFT-9999", ...o });

  it("CH28 edits the safe fields, moves the start date before the chapter starts (the 52-week end follows) and renames the college admin account", async () => {
    const { actor, c } = await created();
    await updateChapter(c.chapterId, edit(), actor, meta, new Date("2026-12-02T10:00:00Z"));
    const ch = await db.chapter.findUniqueOrThrow({ where: { id: c.chapterId } });
    expect(ch).toMatchObject({ name: "Renamed College", seats: 90, paymentRef: "NEFT-9999", adminName: "Dr. Renamed", website: "https://new.example.test", extraEmail: null, adminEmail: "dr.sample@college.example.test" });
    expect(ch.startsOn.toISOString().slice(0, 10)).toBe("2027-02-01");
    expect(ch.endsOn.toISOString().slice(0, 10)).toBe("2028-01-31");
    expect((await db.adminUser.findUniqueOrThrow({ where: { id: c.adminId } })).name).toBe("Dr. Renamed");
    expect(await db.auditLog.count({ where: { action: "chapter.update", entityId: c.chapterId } })).toBe(1);
  });

  it("CH29 a Super Admin can set seats to any number, also below the seats in use (DC-249)", async () => {
    const { actor, c } = await created();
    const mk = (e: string, status: "ACTIVE" | "INVITED" | "DEACTIVATED") => db.member.create({ data: { name: e, email: e, emailKey: normaliseEmail(e), status, chapterId: c.chapterId } });
    await mk("a@example.test", "ACTIVE");
    await mk("b@example.test", "INVITED");
    await mk("c@example.test", "DEACTIVATED");
    await expect(updateChapter(c.chapterId, edit({ seats: "1", startsOn: "2027-01-01" }), actor, meta)).resolves.toBeUndefined();
    expect((await db.chapter.findUniqueOrThrow({ where: { id: c.chapterId } })).seats).toBe(1);
    await expect(updateChapter(c.chapterId, edit({ seats: "200", startsOn: "2027-01-01" }), actor, meta)).resolves.toBeUndefined();
  });

  it("CH30 a Super Admin can move the start date of a chapter that has started; the 52-week end follows (DC-249)", async () => {
    const { actor, c } = await created({ startsOn: "2020-01-01" });
    await expect(updateChapter(c.chapterId, edit({ startsOn: "2020-02-01" }), actor, meta)).resolves.toBeUndefined();
    const ch = await db.chapter.findUniqueOrThrow({ where: { id: c.chapterId } });
    expect(ch.startsOn.toISOString().slice(0, 10)).toBe("2020-02-01");
    expect(ch.endsOn.toISOString().slice(0, 10)).toBe("2021-01-30");
  });

  it("CH32 a Super Admin can change the college admin's email, which is also the sign-in name; an invalid or already-used email is refused (DC-249)", async () => {
    const { actor, c } = await created();
    const other = (await makeAdmin("ADMIN", { email: "taken@example.test" })).admin;
    await expect(updateChapter(c.chapterId, edit({ adminEmail: "taken@example.test" }), actor, meta)).rejects.toMatchObject({ status: 409 });
    await expect(updateChapter(c.chapterId, edit({ adminEmail: "not-an-email" }), actor, meta)).rejects.toBeTruthy();
    await updateChapter(c.chapterId, edit({ adminEmail: "New.Admin@College.Example.Test" }), actor, meta);
    expect((await db.adminUser.findUniqueOrThrow({ where: { id: c.adminId } })).email).toBe("new.admin@college.example.test");
    expect((await db.chapter.findUniqueOrThrow({ where: { id: c.chapterId } })).adminEmail).toBe("new.admin@college.example.test");
    expect(other.id).toBeTruthy();
    await updateChapter(c.chapterId, edit(), actor, meta); // leaving the email out keeps it
    expect((await db.adminUser.findUniqueOrThrow({ where: { id: c.adminId } })).email).toBe("new.admin@college.example.test");
  });

  it("CH31 only a Super Admin edits, suspends, deletes or restores; the common chapter can never be changed", async () => {
    const { actor, c } = await created();
    for (const role of ["ADMIN", "VIEWER", "COLLEGE_ADMIN"] as const) {
      const { admin } = await makeAdmin(role);
      const a = asSession(admin);
      for (const fn of [() => updateChapter(c.chapterId, edit(), a, meta), () => suspendChapter(c.chapterId, a, meta), () => reactivateChapter(c.chapterId, a, meta), () => deleteChapter(c.chapterId, a, meta), () => restoreChapter(c.chapterId, a, meta), () => listDeletedChapters(a)]) {
        await expect(fn()).rejects.toMatchObject({ status: 403 });
      }
    }
    for (const fn of [() => updateChapter("common", edit(), actor, meta), () => suspendChapter("common", actor, meta), () => deleteChapter("common", actor, meta)]) await expect(fn()).rejects.toMatchObject({ status: 404 });
  });

  it("CH32 suspending shows Suspended in the list and detail; reactivating returns the date-based status; neither can be repeated", async () => {
    const { actor, c } = await created({ startsOn: "2020-01-01" });
    await suspendChapter(c.chapterId, actor, meta);
    expect((await getChapter(c.chapterId, actor, "2020-06-01"))!.status).toEqual({ kind: "suspended" });
    expect((await listChapters(actor, "2020-06-01")).find((r) => r.id === c.chapterId)!.suspended).toBe(true);
    await expect(suspendChapter(c.chapterId, actor, meta)).rejects.toMatchObject({ status: 409 });
    await reactivateChapter(c.chapterId, actor, meta);
    expect((await getChapter(c.chapterId, actor, "2020-06-01"))!.status).toEqual({ kind: "active" });
    await expect(reactivateChapter(c.chapterId, actor, meta)).rejects.toMatchObject({ status: 409 });
    expect(await db.auditLog.count({ where: { action: { in: ["chapter.suspend", "chapter.reactivate"] }, entityId: c.chapterId } })).toBe(2);
  });

  it("CH33 a chapter with active or invited students cannot be deleted; once they are removed it goes to the Recycle bin and its admin cannot sign in", async () => {
    const { actor, c } = await created();
    const m = await db.member.create({ data: { name: "S", email: "s@example.test", emailKey: "s@example.test", status: "INVITED", chapterId: c.chapterId } });
    await expect(deleteChapter(c.chapterId, actor, meta)).rejects.toMatchObject({ status: 409 });
    await db.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED" } });
    await deleteChapter(c.chapterId, actor, meta);
    expect((await listChapters(actor)).map((r) => r.id)).not.toContain(c.chapterId);
    expect(await getChapter(c.chapterId, actor)).toBeNull();
    expect((await listDeletedChapters(actor)).map((r) => r.id)).toEqual([c.chapterId]);
    expect((await db.adminUser.findUniqueOrThrow({ where: { id: c.adminId } })).isActive).toBe(false);
    const login = await passwordLogin("dr.sample@college.example.test", c.oneTimePassword, { ip: "10.1.1.1", userAgent: "t" }, "college");
    expect(login.status).toBe("invalid");
    expect(await db.member.count({ where: { chapterId: c.chapterId } })).toBe(1); // the record is kept
  });

  it("CH34 restoring brings the chapter and its college admin back; a chapter that is not deleted cannot be restored", async () => {
    const { actor, c } = await created();
    await expect(restoreChapter(c.chapterId, actor, meta)).rejects.toMatchObject({ status: 404 });
    await deleteChapter(c.chapterId, actor, meta);
    await restoreChapter(c.chapterId, actor, meta);
    expect((await listChapters(actor)).map((r) => r.id)).toContain(c.chapterId);
    expect((await db.adminUser.findUniqueOrThrow({ where: { id: c.adminId } })).isActive).toBe(true);
    const login = await passwordLogin("dr.sample@college.example.test", c.oneTimePassword, { ip: "10.1.1.2", userAgent: "t" }, "college");
    expect(login.status).toBe("ok");
    expect(await db.auditLog.count({ where: { action: { in: ["chapter.delete", "chapter.restore"] }, entityId: c.chapterId } })).toBe(2);
  });
});

describe("common chapter notification address (DC-146)", () => {
  it("CH35 a Super Admin can set the DOS Club chapter's notification address and nothing else; it stays undeletable and unsuspendable", async () => {
    const { admin: sa } = await makeAdmin("SUPER_ADMIN");
    const actor = asSession(sa);
    const before = await db.chapter.findUniqueOrThrow({ where: { id: "common" } });
    await updateCommonChapterEmail({ extraEmail: "club@example.test" }, actor, meta);
    const after = await db.chapter.findUniqueOrThrow({ where: { id: "common" } });
    expect(after.extraEmail).toBe("club@example.test");
    expect({ ...after, extraEmail: null, updatedAt: null }).toEqual({ ...before, extraEmail: null, updatedAt: null });
    expect((await getChapter("common", actor))!.extraEmail).toBe("club@example.test");
    await updateCommonChapterEmail({ extraEmail: "" }, actor, meta);
    expect((await db.chapter.findUniqueOrThrow({ where: { id: "common" } })).extraEmail).toBeNull();
    await expect(updateCommonChapterEmail({ extraEmail: "nope" }, actor, meta)).rejects.toThrow();
    expect(await db.auditLog.count({ where: { action: "chapter.update", entityId: "common" } })).toBe(2);
    for (const role of ["ADMIN", "VIEWER", "COLLEGE_ADMIN"] as const) {
      const { admin } = await makeAdmin(role);
      await expect(updateCommonChapterEmail({ extraEmail: "x@example.test" }, asSession(admin), meta)).rejects.toMatchObject({ status: 403 });
    }
    await expect(deleteChapter("common", actor, meta)).rejects.toMatchObject({ status: 404 });
    await expect(suspendChapter("common", actor, meta)).rejects.toMatchObject({ status: 404 });
  });

  it("CH36 a chapter with students mapped to it cannot be deleted, even if its members are deactivated; with none mapped it can (OQ-93)", async () => {
    const { admin: sa } = await makeAdmin("SUPER_ADMIN");
    const actor = asSession(sa);
    const c = await createChapter(input(), actor, meta);
    const m = await seedMasters();
    const s = await db.student.create({ data: { studentCode: "CH36-1", fullName: "Chapter Sample", email: "ch36@example.test", phone: "+919000000936", degreeId: m.degree.id, departmentId: m.cse.id, statusId: m.active.id, graduationYear: 2028, chapterId: c.chapterId } });
    await expect(deleteChapter(c.chapterId, actor, meta)).rejects.toMatchObject({ status: 409 });
    await db.student.update({ where: { id: s.id }, data: { deletedAt: new Date() } });
    await expect(deleteChapter(c.chapterId, actor, meta)).rejects.toMatchObject({ status: 409 }); // soft-deleted students are still mapped
    await db.student.delete({ where: { id: s.id } });
    await deleteChapter(c.chapterId, actor, meta);
    expect((await listDeletedChapters(actor)).map((r) => r.id)).toEqual([c.chapterId]);
  });
});
