// DC-240: give every registered, complete member who has no Student record one, so the admin Students list matches the members.
// Safe to repeat: a member with a record is skipped, and each member is created once. A member it cannot create (for example a mobile number already used by another student)
// is counted and left alone; the reason is printed as a count, never with names or numbers.
// Run by the owner against the live database (counts only first):
//   npx tsx --conditions=react-server --env-file=.env.prod.local scripts/backfill-students.ts          (counts only)
//   npx tsx --conditions=react-server --env-file=.env.prod.local scripts/backfill-students.ts --yes    (writes)
import { db } from "../src/lib/db";
import { ensureStudentForMember } from "../src/server/member-student";

const complete = { registeredAt: { not: null }, mobile: { not: null }, college: { not: null }, courseStartYear: { not: null }, passOutYear: { not: null }, degreeId: { not: null }, departmentId: { not: null } } as const;

export async function backfillStudents(yes: boolean) {
  const ids = (await db.member.findMany({ where: { ...complete, studentId: null, status: { not: "DEACTIVATED" } }, select: { id: true } })).map((m) => m.id);
  const result = { found: ids.length, created: 0, failed: {} as Record<string, number> };
  if (!yes) return result;
  for (const id of ids) {
    try { await ensureStudentForMember(id); result.created += 1; }
    catch (e) { const why = e instanceof Error ? e.message : "Unknown error"; result.failed[why] = (result.failed[why] ?? 0) + 1; }
  }
  return result;
}

async function main() {
  const yes = process.argv.includes("--yes");
  const r = await backfillStudents(yes);
  console.log(`${r.found} complete members have no Student record.`);
  console.log(yes ? `Created ${r.created}. Not created: ${JSON.stringify(r.failed)}` : "Nothing written. Run again with --yes to write.");
  await db.$disconnect();
}

if (process.argv[1]?.endsWith("backfill-students.ts")) main();
