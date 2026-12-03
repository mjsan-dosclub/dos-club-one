import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { ensureStudentForMember } from "@/server/member-student";
import { audienceCount, bannerFor, createAnnouncement, deliverAnnouncement, sendDueAnnouncements } from "@/server/announcements";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

let degreeId = "", departmentId = "", n = 0, roleId = "", otherRoleId = "";
const madeRoles: string[] = [];
const asSession = (a: { id: string; email: string; name: string }, role: "SUPER_ADMIN" | "COLLEGE_ADMIN"): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });

async function student(targetRoleId: string | null, over: Record<string, unknown> = {}) {
  const { status, registeredAt, ...rest } = over as { status?: "DEACTIVATED"; registeredAt?: null };
  n++;
  const email = `ann${n}@college.example.test`;
  const m = await db.member.create({ data: { name: `Ann ${n}`, email, emailKey: normaliseEmail(email), status: "ACTIVE", mobile: `90000${40000 + n}`, yearOfStudy: "2nd year", college: "Sample College", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, registeredAt: new Date("2026-11-01"), ...rest } });
  const studentId = await ensureStudentForMember(m.id);
  await db.student.update({ where: { id: studentId }, data: { targetRoleId } });
  if (status || registeredAt === null) await db.member.update({ where: { id: m.id }, data: { ...(status ? { status } : {}), ...(registeredAt === null ? { registeredAt: null } : {}) } });
  return m;
}

beforeEach(async () => {
  await resetData();
  await db.announcement.deleteMany();
  await db.nudge.deleteMany();
  await db.member.deleteMany();
  degreeId = (await db.degree.upsert({ where: { nameKey: "b.e." }, create: { name: "B.E.", nameKey: "b.e.", level: "UG" }, update: { isActive: true } })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: { isActive: true } })).id;
  if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active-test", isDefault: true } });
  const base = await db.ontRole.findFirstOrThrow();
  const a = await db.ontRole.create({ data: { name: "Announce Role A", categoryId: base.categoryId, track: base.track, levelMin: 1, levelMax: 5 } });
  const b = await db.ontRole.create({ data: { name: "Announce Role B", categoryId: base.categoryId, track: base.track, levelMin: 1, levelMax: 5 } });
  madeRoles.push(a.id, b.id);
  roleId = a.id; otherRoleId = b.id;
});
afterEach(async () => {
  await db.student.updateMany({ where: { targetRoleId: { in: madeRoles } }, data: { targetRoleId: null } });
  if (madeRoles.length) await db.ontRole.deleteMany({ where: { id: { in: madeRoles.splice(0) } } });
});

const form = (over: Record<string, string> = {}) => ({ type: "NEW_ROLE", subjectId: roleId, message: "New role: Announce Role A. Come check your skills.", mode: "now", ...over });

describe("Announcements (canvas 53, DC-088)", () => {
  it("ANN-01 reaches only registered, active students who target the role", async () => {
    const hit = await student(roleId);
    await student(otherRoleId);
    await student(null);
    await student(roleId, { status: "DEACTIVATED" });
    await student(roleId, { registeredAt: null });
    expect(await audienceCount("NEW_ROLE", roleId)).toBe(1);
    const { admin } = await makeAdmin("SUPER_ADMIN");
    const r = await createAnnouncement(asSession(admin, "SUPER_ADMIN"), form());
    expect(r.delivered).toBe(1);
    const nudges = await db.nudge.findMany({ where: { kind: "ANNOUNCEMENT" } });
    expect(nudges.map((x) => x.memberId)).toEqual([hit.id]);
    expect(nudges[0]).toMatchObject({ title: "New role: Announce Role A", body: "New role: Announce Role A. Come check your skills.", href: "/student/career-plan" });
    expect((await db.announcement.findFirstOrThrow()).deliveredCount).toBe(1);
  });
  it("ANN-02 delivering twice never sends twice; push off marks the nudge as already pushed, push on leaves it for the push", async () => {
    await student(roleId);
    const { admin } = await makeAdmin("SUPER_ADMIN");
    const off = await createAnnouncement(asSession(admin, "SUPER_ADMIN"), form());
    await deliverAnnouncement(off.id);
    expect(await db.nudge.count()).toBe(1);
    expect((await db.nudge.findFirstOrThrow()).pushedAt).not.toBeNull();
    await db.nudge.deleteMany();
    const on = await createAnnouncement(asSession(admin, "SUPER_ADMIN"), form({ sendPush: "on" }));
    expect(on.delivered).toBe(1);
    // pushNudges ran with no subscribed browsers, so the nudge still waits for one
    expect((await db.nudge.findFirstOrThrow()).pushedAt).toBeNull();
  });
  it("ANN-03 a scheduled announcement waits for its date, then the daily run sends it once", async () => {
    await student(roleId);
    const { admin } = await makeAdmin("SUPER_ADMIN");
    const now = new Date("2026-12-10T05:00:00Z");
    const r = await createAnnouncement(asSession(admin, "SUPER_ADMIN"), form({ mode: "schedule", scheduledFor: "2026-12-12" }), {}, now);
    expect(r.delivered).toBeNull();
    expect((await sendDueAnnouncements(new Date("2026-12-11T05:00:00Z"))).sent).toBe(0);
    expect((await sendDueAnnouncements(new Date("2026-12-12T05:00:00Z"))).sent).toBe(1);
    expect((await sendDueAnnouncements(new Date("2026-12-13T05:00:00Z"))).sent).toBe(0);
    expect(await db.nudge.count()).toBe(1);
  });
  it("ANN-04 only a Super Admin; message length, type, past date and unknown role are refused", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN");
    await expect(createAnnouncement(asSession(admin, "COLLEGE_ADMIN"), form())).rejects.toMatchObject({ status: 403 });
    const sa = asSession((await makeAdmin("SUPER_ADMIN")).admin, "SUPER_ADMIN");
    await expect(createAnnouncement(sa, form({ message: "x".repeat(121) }))).rejects.toBeTruthy();
    await expect(createAnnouncement(sa, form({ type: "OTHER" }))).rejects.toBeTruthy();
    await expect(createAnnouncement(sa, form({ mode: "schedule", scheduledFor: "2020-01-01" }))).rejects.toMatchObject({ status: 400 });
    await expect(createAnnouncement(sa, form({ subjectId: "no-such-role" }))).rejects.toMatchObject({ status: 400 });
    expect(await db.announcement.count()).toBe(0);
  });
  it("ANN-05 the My record banner shows only when the box was ticked, and goes once dismissed", async () => {
    const m = await student(roleId);
    const sa = asSession((await makeAdmin("SUPER_ADMIN")).admin, "SUPER_ADMIN");
    await createAnnouncement(sa, form());
    expect(await bannerFor(m.id)).toBeNull();
    await createAnnouncement(sa, form({ showBanner: "on", message: "Banner message" }));
    expect(await bannerFor(m.id)).toMatchObject({ title: "New role: Announce Role A", body: "Banner message" });
    await db.nudge.updateMany({ where: { memberId: m.id }, data: { dismissedAt: new Date() } });
    expect(await bannerFor(m.id)).toBeNull();
  });
});
