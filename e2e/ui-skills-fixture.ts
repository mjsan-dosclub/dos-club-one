import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Skills design specs (boards 44 to 47), after the app is up: the notifications fixture's fake member gets a target role with some skills
// met, and an ongoing 12-week internship (week 6 now) with a mentor, one reviewed and one submitted weekly report. Prints TOKEN:<member session token>. Fake data only.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const DAY = 86_400_000;

async function main() {
  const out = execSync("npx tsx e2e/ui-notifications-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  await fetch("http://localhost:3100/student", { headers: { cookie: `dos_member_session=${token}` }, redirect: "manual" }); // creates the linked Student record
  const db = scriptClient(TEST_DB);
  const student = await db.student.findUniqueOrThrow({ where: { email: "ui-notes@example.test" } });
  const role = await db.ontRole.findFirstOrThrow({ where: { name: "Software Engineer" }, include: { skills: true } });
  await db.student.update({ where: { id: student.id }, data: { targetRoleId: role.id } });
  await db.studentSkill.deleteMany({ where: { studentId: student.id } });
  for (const [i, s] of role.skills.entries()) if (i < 2) await db.studentSkill.create({ data: { studentId: student.id, skillCode: s.skillCode, selfLevel: s.level } });
  await db.internshipProgram.deleteMany({ where: { code: "INT-9999-001" } });
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime();
  const p = await db.internshipProgram.create({ data: { code: "INT-9999-001", companyName: "Sample Company", mentorName: "Sample Mentor", title: "Data Analyst Intern", description: "Weekly dashboards for the sample company.", country: "India", workMode: "REMOTE", seats: 1, durationValue: 12, durationUnit: "WEEKS", startDate: new Date(today - 35 * DAY), status: "ONGOING" } });
  const a = await db.internshipAssignment.create({ data: { programId: p.id, studentId: student.id } });
  const rep = (weekNo: number, status: string) => ({ assignmentId: a.id, weekNo, fileName: `week${weekNo}.pdf`, fileType: "pdf", sizeBytes: 2000, data: new Uint8Array(8), status });
  await db.weeklyReport.createMany({ data: [rep(4, "ACCEPTED"), rep(5, "SUBMITTED")] });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
