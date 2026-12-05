// DC-140 step B (restored, DC-200): give every student without a chapter one. A student with a member gets that member's chapter
// (a member with no chapter is in the common DOS Club chapter); a student with no member goes to the DOS Club chapter.
// Students that already have a chapter are never touched. Plain SQL so it still runs now that the Prisma model says chapterId is required.
// Run by the owner against the live database BEFORE prod:migrate applies 20261205220000_one_drop_institutions (that migration refuses while any student has no chapter):
//   npx tsx --env-file=.env.prod.local scripts/backfill-student-chapter.ts          (counts only)
//   npx tsx --env-file=.env.prod.local scripts/backfill-student-chapter.ts --yes    (writes)
import { scriptClient } from "../prisma/client-for-scripts";

type Db = Pick<ReturnType<typeof scriptClient>, "$queryRaw" | "$executeRaw">;

export async function backfillStudentChapter(db: Db, yes: boolean) {
  const [c] = await db.$queryRaw<{ found: number; from_member: number; common: number }[]>`
    SELECT count(*)::int AS found,
           count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "one"."members" m WHERE m."studentId" = s.id))::int AS from_member,
           (SELECT count(*)::int FROM "one"."chapters" WHERE kind = 'COMMON') AS common
    FROM "public"."students" s WHERE s."chapterId" IS NULL`;
  const result = { found: c!.found, fromMember: c!.from_member, toCommon: c!.found - c!.from_member, updated: 0 };
  if (!yes || result.found === 0) return result;
  if (c!.common !== 1) throw new Error("Expected exactly one common DOS Club chapter. Nothing was written.");
  result.updated = await db.$executeRaw`
    UPDATE "public"."students" s SET "chapterId" = COALESCE(
      (SELECT m."chapterId" FROM "one"."members" m WHERE m."studentId" = s.id AND m."chapterId" IS NOT NULL LIMIT 1),
      (SELECT id FROM "one"."chapters" WHERE kind = 'COMMON'))
    WHERE s."chapterId" IS NULL`;
  return result;
}

async function main() {
  const yes = process.argv.includes("--yes");
  const db = scriptClient();
  const r = await backfillStudentChapter(db, yes);
  console.log(`${r.found} students have no chapter: ${r.fromMember} take their member's chapter, ${r.toCommon} go to DOS Club.`);
  console.log(yes ? `Updated ${r.updated}.` : "Nothing written. Run again with --yes to write.");
  await db.$disconnect();
}

if (process.argv[1]?.endsWith("backfill-student-chapter.ts")) main();
