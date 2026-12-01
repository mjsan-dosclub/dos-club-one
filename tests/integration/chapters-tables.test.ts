import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { normaliseEmail } from "@/server/identity/resolve";

beforeEach(async () => {
  await resetData();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
});

describe("M2 chapter tables (schema one)", () => {
  it("CH08 the migration creates exactly one common DOS Club chapter and nothing else", async () => {
    const all = await db.chapter.findMany();
    expect(all.map((c) => [c.id, c.kind])).toEqual([["common", "COMMON"]]);
  });

  it("CH09 a College admin account links to one chapter, and an admin cannot be linked twice", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN");
    expect(admin.role).toBe("COLLEGE_ADMIN");
    const a = await db.chapter.create({ data: { name: "Sample College", seats: 75, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31"), paymentRef: "INV-1" } });
    const b = await db.chapter.create({ data: { name: "Other College", seats: 50, startsOn: new Date("2027-01-15"), endsOn: new Date("2028-01-14") } });
    await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: a.id } });
    await expect(db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: b.id } })).rejects.toThrow();
  });

  it("CH10 members belong to a chapter; seats used count only members who are not deactivated", async () => {
    const c = await db.chapter.create({ data: { name: "Sample College", seats: 3, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    const mk = (email: string, status: "INVITED" | "ACTIVE" | "DEACTIVATED") => db.member.create({ data: { name: email, email, emailKey: normaliseEmail(email), status, chapterId: c.id } });
    await mk("a@example.test", "ACTIVE");
    await mk("b@example.test", "INVITED");
    await mk("c@example.test", "DEACTIVATED");
    expect(await db.member.count({ where: { chapterId: c.id, status: { not: "DEACTIVATED" } } })).toBe(2);
  });

  it("CH11 deleting a College admin account removes its chapter link but never the chapter or its students", async () => {
    const { admin } = await makeAdmin("COLLEGE_ADMIN");
    const c = await db.chapter.create({ data: { name: "Sample College", seats: 3, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    await db.member.create({ data: { name: "S", email: "s@example.test", emailKey: "s@example.test", chapterId: c.id } });
    await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: c.id } });
    await db.adminUser.delete({ where: { id: admin.id } });
    expect(await db.chapterAdmin.count()).toBe(0);
    expect(await db.chapter.count({ where: { id: c.id } })).toBe(1);
    expect(await db.member.count({ where: { chapterId: c.id } })).toBe(1);
  });
});
