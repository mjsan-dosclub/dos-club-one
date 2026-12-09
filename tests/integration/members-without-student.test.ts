import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { membersWithoutStudent } from "@/server/members-without-student";
import { resetData } from "../helpers";

const mk = (email: string, over: Record<string, unknown> = {}) => db.member.create({ data: { name: "Asha", email, emailKey: normaliseEmail(email), ...over } });

beforeEach(async () => { await resetData(); await db.member.deleteMany(); });

describe("Members who are not on the Students list (DC-241)", () => {
  it("MWS01 lists live members with no Student record and says why; leaves out linked and deactivated members", async () => {
    const deg = await db.degree.upsert({ where: { nameKey: "mws-degree" }, create: { name: "Mws", nameKey: "mws-degree", level: "UG" }, update: {} });
    const dep = await db.department.upsert({ where: { nameKey: "mws-dep" }, create: { name: "Mws Dep", nameKey: "mws-dep" }, update: {} });
    await mk("new@college.example.test");
    await mk("half@college.example.test", { registeredAt: new Date(), mobile: "9000011111" });
    await mk("clash@college.example.test", { registeredAt: new Date(), mobile: "9000012222", college: "C", courseStartYear: 2025, passOutYear: 2029, degreeId: deg.id, departmentId: dep.id });
    await mk("gone@college.example.test", { status: "DEACTIVATED" });
    const rows = await membersWithoutStudent();
    expect(rows.map((r) => [r.email, r.reason])).toEqual([
      ["clash@college.example.test", "Mobile number already used by another student"],
      ["half@college.example.test", "Details missing"],
      ["new@college.example.test", "Not registered yet"],
    ]);
  });
});
