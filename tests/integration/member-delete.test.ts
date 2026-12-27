import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { resetData, seedMasters, studentInput, makeAdmin } from "../helpers";
import { deleteMember } from "@/server/member-delete";
import { normaliseEmail } from "@/server/identity/resolve";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });

const email = "gone@college.example.test";
let su: ReturnType<typeof asSession>, memberId: string, otherId: string, studentId: string, chapterId: string;

beforeEach(async () => {
  await resetData();
  await db.certificate.deleteMany(); await db.member.deleteMany(); // the rows that hang from a member go with it
  const m = await seedMasters();
  chapterId = m.ch.id;
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  const st = await db.student.create({ data: { ...studentInput(m, 1, { email }), studentCode: "DOS-2027-90001", statusId: (await db.studentStatus.findFirstOrThrow()).id, graduationYear: 2027 } as never });
  studentId = st.id;
  const mk = (e: string, extra: object = {}) => db.member.create({ data: { name: "Gone Person", email: e, emailKey: normaliseEmail(e), status: "ACTIVE", registeredAt: new Date(), chapterId, ...extra } });
  memberId = (await mk(email, { mobile: "+919000012345", college: "Sample College", certificateName: "GONE PERSON", studentId })).id;
  otherId = (await mk("stays@college.example.test")).id;
  await db.identityLink.create({ data: { memberId, provider: "GOOGLE", providerUserId: "g-gone" } });
  await db.memberSession.create({ data: { id: "sess-gone", memberId, expiresAt: new Date(Date.now() + 3_600_000) } });
  await db.membershipRenewal.create({ data: { memberId, termStart: new Date("2027-01-01"), termEnd: new Date("2027-12-31"), tier: "STUDYING", price: 1000, gatewayCharge: 20, total: 1020, status: "PAID" as never } });
  await db.certificate.create({ data: { certificateId: "OSF-MDL-1", memberId, episodeId: 1, episodeNumber: 1, recipientName: "GONE PERSON", certificateTitle: "t", sessionDate: new Date("2027-02-05"), seconds: 2400, linkSentTo: email } });
});

// One shared test database: leave nothing behind that another file cannot clear.
afterAll(async () => { await db.certificate.deleteMany(); await db.member.deleteMany(); await resetData(); });

const run = (confirm = "DELETE", actor = su) => deleteMember(memberId, { confirm }, actor, {});

describe("delete a member on request (DC-368)", () => {
  it("MDL-01 empties the member, removes sign-in and the student record, and leaves other members alone", async () => {
    await run();
    const m = await db.member.findUniqueOrThrow({ where: { id: memberId } });
    expect(m).toMatchObject({ name: "Deleted member", status: "DEACTIVATED", mobile: null, college: null, certificateName: null, studentId: null });
    expect(m.email).not.toContain("gone@");
    expect(m.emailKey).not.toContain("gone");
    expect(await db.identityLink.count({ where: { memberId } })).toBe(0);
    expect(await db.memberSession.count({ where: { memberId } })).toBe(0);
    expect(await db.student.findUnique({ where: { id: studentId } })).toBeNull();
    expect((await db.member.findUniqueOrThrow({ where: { id: otherId } })).name).toBe("Gone Person");
  });

  it("MDL-02 keeps payment records and the certificate with its name, without the address it was sent to", async () => {
    await run();
    expect(await db.membershipRenewal.count({ where: { memberId } })).toBe(1);
    expect(await db.certificate.findUniqueOrThrow({ where: { certificateId: "OSF-MDL-1" } })).toMatchObject({ memberId, recipientName: "GONE PERSON", linkSentTo: null });
  });

  it("MDL-03 writes one audit entry without the member's personal details", async () => {
    await run();
    const rows = await db.auditLog.findMany({ where: { action: "member.delete", entityId: memberId } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows[0], (_k, v) => (typeof v === "bigint" ? String(v) : v))).not.toMatch(/gone@|Gone Person|9000012345/i);
  });

  it("MDL-04 refuses without the typed word, for an Admin, and a second time", async () => {
    await expect(run("delete me")).rejects.toMatchObject({ status: 400 });
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(run("DELETE", admin)).rejects.toMatchObject({ status: 403 });
    expect((await db.member.findUniqueOrThrow({ where: { id: memberId } })).name).toBe("Gone Person");
    await run();
    await expect(run()).rejects.toMatchObject({ status: 409 });
  });
});
