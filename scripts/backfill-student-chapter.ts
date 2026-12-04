// DC-140 step B: give every student without a chapter one. A student with a member gets that member's chapter
// (a member with no chapter is in the common DOS Club chapter); a student with no member goes to the DOS Club chapter.
// Students that already have a chapter are never touched. Run by the owner against the live database, after prod:migrate:
//   npx tsx --env-file=.env.prod.local scripts/backfill-student-chapter.ts          (counts only)
//   npx tsx --env-file=.env.prod.local scripts/backfill-student-chapter.ts --yes    (writes)
import { scriptClient } from "../prisma/client-for-scripts";

type Db = Pick<ReturnType<typeof scriptClient>, "student" | "member" | "chapter">;

export async function backfillStudentChapter(db: Db, yes: boolean) {
  const common = await db.chapter.findFirstOrThrow({ where: { kind: "COMMON" }, select: { id: true } });
  const students = await db.student.findMany({ where: { chapterId: null }, select: { id: true } });
  const members = await db.member.findMany({ where: { studentId: { in: students.map((s) => s.id) } }, select: { studentId: true, chapterId: true } });
  const viaMember = new Map(members.map((m) => [m.studentId!, m.chapterId ?? common.id]));
  const target = (id: string) => viaMember.get(id) ?? common.id;
  const fromMember = students.filter((s) => viaMember.has(s.id)).length;
  const result = { found: students.length, fromMember, toCommon: students.length - fromMember, updated: 0 };
  if (!yes) return result;
  const byChapter = new Map<string, string[]>();
  for (const s of students) byChapter.set(target(s.id), [...(byChapter.get(target(s.id)) ?? []), s.id]);
  for (const [chapterId, ids] of byChapter) result.updated += (await db.student.updateMany({ where: { id: { in: ids }, chapterId: null }, data: { chapterId } })).count;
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
