import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the student Event activity spec: the Super Admin session and fixture student 1, plus a matching OSF contact with two sessions (one present by an admin adjustment, one not yet synced).
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-adm-student-fixture.ts 1", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const db = scriptClient(TEST_DB);
  const email = "SP-Fixture-1@example.test"; // another letter case on purpose
  await db.osfAttendanceOverrides.deleteMany({ where: { episode_registrations: { students: { email: { equals: email, mode: "insensitive" } } } } });
  await db.osfEpisodeRegistrations.deleteMany({ where: { students: { email: { equals: email, mode: "insensitive" } } } });
  await db.osfStudents.deleteMany({ where: { email: { equals: email, mode: "insensitive" } } });
  const mk = async (n: number, title: string, date: string) => (await db.osfEpisodes.findFirst({ where: { episode_number: n } })) ?? db.osfEpisodes.create({ data: { episode_number: n, title, event_date: new Date(`${date}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", presenter_name: "Sample" } });
  const [e1, e2] = [await mk(9931, "UI activity one", "2026-11-20"), await mk(9932, "UI activity two", "2026-11-27")];
  const s = await db.osfStudents.create({ data: { email, full_name: "Sp Student 1" } });
  const r1 = await db.osfEpisodeRegistrations.create({ data: { episode_id: e1.id, student_id: s.id, registered_at: new Date("2026-11-10T06:00:00Z") } });
  await db.osfEpisodeRegistrations.create({ data: { episode_id: e2.id, student_id: s.id, registered_at: new Date("2026-11-18T06:00:00Z") } });
  await db.osfAttendanceOverrides.create({ data: { registration_id: r1.id, status: "present", note: "Fixture" } });
  await db.$disconnect();
  process.stdout.write(out);
}
main();
