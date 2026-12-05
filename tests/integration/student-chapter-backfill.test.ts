import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { backfillStudentChapter } from "../../scripts/backfill-student-chapter";
import { resetData, seedMasters, studentInput } from "../helpers";
import { normaliseEmail } from "@/server/identity/resolve";

describe("Student chapter backfill (DC-140 step B)", () => {
  beforeEach(async () => {
    await resetData();
    await db.memberSession.deleteMany();
    await db.invite.deleteMany();
    await db.identityLink.deleteMany();
    await db.member.deleteMany();
    await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  });

  // The column is NOT NULL since step E; the script is for the live database before that migration, so the test relaxes the column for its own run.
  const relax = () => db.$executeRawUnsafe(`ALTER TABLE "public"."students" ALTER COLUMN "chapterId" DROP NOT NULL`);
  const restore = () => db.$executeRawUnsafe(`ALTER TABLE "public"."students" ALTER COLUMN "chapterId" SET NOT NULL`);
  it("STB-01 without --yes it only counts; with --yes students take their member's chapter, or DOS Club; existing chapters stay; safe to repeat", async () => {
    const m = await seedMasters();
    await relax();
    try {
    const mk = async (i: number, over: Record<string, unknown> = {}) => {
      const st = await db.student.create({ data: { ...studentInput(m, i, over), studentCode: `STB-${i}` } as never });
      if (!over.chapterId) await db.$executeRaw`UPDATE "public"."students" SET "chapterId" = NULL WHERE id = ${st.id}`;
      return st;
    };
    const college = await db.chapter.create({ data: { name: "Sample College", seats: 10, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    const other = await db.chapter.create({ data: { name: "Other College", seats: 10, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    const a = await mk(1); // member in a college chapter
    const b = await mk(2); // member with no chapter (common)
    const c = await mk(3); // no member
    const d = await mk(4, { chapterId: other.id }); // already has a chapter
    const member = (e: string, studentId: string, chapterId: string | null) => db.member.create({ data: { name: e, email: e, emailKey: normaliseEmail(e), status: "ACTIVE", chapterId, studentId } });
    await member("a@example.test", a.id, college.id);
    await member("b@example.test", b.id, null);
    await member("d@example.test", d.id, college.id); // must not move the student that already has a chapter

    const dry = await backfillStudentChapter(db, false);
    expect(dry).toEqual({ found: 3, fromMember: 2, toCommon: 1, updated: 0 });
    expect((await db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM "public"."students" WHERE "chapterId" IS NULL`)[0]!.n).toBe(3);

    const done = await backfillStudentChapter(db, true);
    expect(done).toEqual({ found: 3, fromMember: 2, toCommon: 1, updated: 3 });
    const of = async (id: string) => (await db.student.findUniqueOrThrow({ where: { id } })).chapterId;
    expect(await of(a.id)).toBe(college.id);
    expect(await of(b.id)).toBe("common");
    expect(await of(c.id)).toBe("common");
    expect(await of(d.id)).toBe(other.id);
    expect(await backfillStudentChapter(db, true)).toEqual({ found: 0, fromMember: 0, toCommon: 0, updated: 0 });
    } finally {
      await db.$executeRawUnsafe(`UPDATE "public"."students" SET "chapterId" = 'common' WHERE "chapterId" IS NULL`);
      await restore();
    }
  });
});
