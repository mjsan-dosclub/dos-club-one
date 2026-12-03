import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { SIGN_IN_TOTALS_MIN_STUDENTS, signInTotals } from "@/server/public-stats";
import { resetData } from "../helpers";

beforeEach(async () => { await resetData(); await db.member.deleteMany(); await db.chapter.deleteMany({ where: { kind: "COLLEGE" } }); });

describe("Sign-in page totals (DC-094)", () => {
  it("SGN-01 counts college chapters and registered, active students in chapters; hidden below 500", async () => {
    const c = await db.chapter.create({ data: { name: "Totals College", seats: 100, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    await db.chapter.create({ data: { name: "Deleted College", seats: 10, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31"), deletedAt: new Date() } });
    const mk = (n: number, over: Record<string, unknown> = {}) => db.member.create({ data: { name: `T${n}`, email: `tot${n}@example.test`, emailKey: `tot${n}@example.test`, status: "ACTIVE", registeredAt: new Date(), chapterId: c.id, ...over } });
    await mk(1); await mk(2); await mk(3, { status: "DEACTIVATED" }); await mk(4, { registeredAt: null }); await mk(5, { chapterId: null });
    expect(await signInTotals()).toEqual({ chapters: 1, students: 2, show: false });
  });
  it("SGN-02 shows from the threshold", async () => {
    const c = await db.chapter.create({ data: { name: "Totals College", seats: 600, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    await db.member.createMany({ data: Array.from({ length: SIGN_IN_TOTALS_MIN_STUDENTS }, (_, i) => ({ name: `B${i}`, email: `bulk${i}@example.test`, emailKey: `bulk${i}@example.test`, status: "ACTIVE" as const, registeredAt: new Date(), chapterId: c.id })) });
    expect(await signInTotals()).toMatchObject({ chapters: 1, students: SIGN_IN_TOTALS_MIN_STUDENTS, show: true });
  });
});
