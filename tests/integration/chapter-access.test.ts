import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail, type ProviderProfile } from "@/server/identity/resolve";
import { signInWithProfile } from "@/server/identity/service";
import { resolveMemberSession, createMemberSession, sessionEndReason, chapterBlockForToken } from "@/server/identity/session";
import { handleProviderCallback, SIGN_IN_PATHS } from "@/server/identity/callback";
import { makeAdmin, resetData } from "../helpers";
import { listSeats, addStudent } from "@/server/seats";
import type { SessionAdmin } from "@/server/auth/session";
import type { RuntimeFlags } from "@/server/runtime-flags";
const LIVE: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };

const prof = (email: string): ProviderProfile => ({ provider: "google", providerUserId: `g-${email}`, email, emailVerified: true });
const D = (s: string) => new Date(`${s}T10:00:00Z`);

async function chapterWith(startsOn: string, endsOn: string, suspended = false) {
  const ch = await db.chapter.create({ data: { name: "Sample College", seats: 5, startsOn: new Date(startsOn), endsOn: new Date(endsOn), suspendedAt: suspended ? new Date() : null } });
  const m = await db.member.create({ data: { name: "Asha", email: "asha@college.example.test", emailKey: normaliseEmail("asha@college.example.test"), chapterId: ch.id } });
  return { ch, m };
}

beforeEach(async () => {
  await resetData();
  await db.emailMessage.deleteMany();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
});

describe("students and their chapter (canvas 06, DC-025)", () => {
  it("ACC01 an active chapter signs the student in; the grace period still does", async () => {
    await chapterWith("2027-01-01", "2027-12-31");
    expect((await signInWithProfile(prof("asha@college.example.test"), null, { now: D("2027-06-01") })).sessionToken).toBeTruthy();
    expect((await signInWithProfile(prof("asha@college.example.test"), null, { now: D("2028-01-03") })).chapterBlock).toBeUndefined();
  });

  it("ACC02 before the start date: the student is linked but not signed in, and told the date", async () => {
    await chapterWith("2027-01-01", "2027-12-31");
    const r = await signInWithProfile(prof("asha@college.example.test"), null, { now: D("2026-12-20") });
    expect(r.sessionToken).toBeUndefined();
    expect(r.chapterBlock).toEqual({ reason: "not_started", on: "2027-01-01", chapterName: "Sample College" });
    expect(await db.identityLink.count()).toBe(1);
  });

  it("ACC03 after the grace period, and while suspended, the student is blocked with the reason", async () => {
    await chapterWith("2027-01-01", "2027-12-31");
    expect((await signInWithProfile(prof("asha@college.example.test"), null, { now: D("2028-02-01") })).chapterBlock).toMatchObject({ reason: "expired", on: "2027-12-31" });
    await db.chapter.updateMany({ data: { suspendedAt: new Date() } });
    expect((await signInWithProfile(prof("asha@college.example.test"), null, { now: D("2027-06-01") })).chapterBlock).toMatchObject({ reason: "suspended", chapterName: "Sample College" });
  });

  it("ACC04 a session that is already open stops working the moment the chapter is suspended or ends, and works again when it is reactivated", async () => {
    const { ch, m } = await chapterWith("2027-01-01", "2027-12-31");
    const token = await createMemberSession(m.id, { now: D("2027-06-01") });
    expect((await resolveMemberSession(token, D("2027-06-01")))?.memberId).toBe(m.id);
    await db.chapter.update({ where: { id: ch.id }, data: { suspendedAt: new Date() } });
    expect(await resolveMemberSession(token, D("2027-06-01"))).toBeNull();
    expect(await chapterBlockForToken(token, D("2027-06-01"))).toMatchObject({ reason: "suspended" });
    await db.chapter.update({ where: { id: ch.id }, data: { suspendedAt: null } });
    expect((await resolveMemberSession(token, D("2027-06-01")))?.memberId).toBe(m.id);
    expect(await resolveMemberSession(token, D("2028-02-01"))).toBeNull(); // chapter over
    expect(await sessionEndReason(token)).toBeNull(); // not "signed in elsewhere"
  });

  it("ACC05 members of the common chapter, or of no chapter, are never blocked by dates", async () => {
    const m = await db.member.create({ data: { name: "Ravi", email: "ravi@example.test", emailKey: "ravi@example.test", chapterId: null } });
    const t = await createMemberSession(m.id, { now: D("2035-01-01") });
    expect((await resolveMemberSession(t, D("2035-01-01")))?.memberId).toBe(m.id);
    await db.member.update({ where: { id: m.id }, data: { chapterId: "common" } });
    expect((await resolveMemberSession(t, D("2035-01-01")))?.memberId).toBe(m.id);
  });

  it("ACC06 the sign-in callback sends a blocked student to the blocked card with the reason, the chapter name and the date", async () => {
    await chapterWith("2027-01-01", "2027-12-31");
    const g = { provider: "google" as const, raw: { sub: "g-x", email: "asha@college.example.test", email_verified: true } };
    const r = await handleProviderCallback(g, undefined, {}, new Date("2026-12-20T10:00:00Z"));
    expect(r.redirect).toBe(SIGN_IN_PATHS.blocked);
    expect(r.flash).toEqual({ kind: "chapter_not_started", chapter: "Sample College", at: "2027-01-01", email: "asha@college.example.test" });
    expect(r.sessionToken).toBeUndefined();
  });
});

describe("college admin of a suspended chapter", () => {
  const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
  const meta = { ip: "127.0.0.1", userAgent: "t" };
  const deps = { mail: async () => ({ ok: true as const, provider: "resend" as const, id: "x" }), flags: LIVE, origin: "https://one.example.test", now: D("2027-06-01") };

  it("ACC07 can look at the seats but every change is refused until the chapter is reactivated", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN");
    const ch = await db.chapter.create({ data: { name: "Sample College", seats: 3, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31"), suspendedAt: new Date() } });
    await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: ch.id } });
    const a = asSession(admin);
    const view = await listSeats(a, deps.now);
    expect(view.summary.status).toEqual({ kind: "suspended" });
    await expect(addStudent(a, { name: "New Person", email: "new@college.example.test" }, meta, deps)).rejects.toMatchObject({ status: 403 });
    await db.chapter.update({ where: { id: ch.id }, data: { suspendedAt: null } });
    await expect(addStudent(a, { name: "New Person", email: "new@college.example.test" }, meta, deps)).resolves.toBeTruthy();
  });

  it("ACC08 a deleted chapter's college admin has no access at all", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN");
    const ch = await db.chapter.create({ data: { name: "Gone College", seats: 3, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31"), deletedAt: new Date() } });
    await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: ch.id } });
    await expect(listSeats(asSession(admin), deps.now)).rejects.toMatchObject({ status: 403 });
  });
});
