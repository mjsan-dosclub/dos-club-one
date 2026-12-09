import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by SKL02: the notifications fixture's fake member loses the mobile number and the linked Student. Prints TOKEN:<member session token>. Fake data only.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
async function main() {
  const out = execSync("npx tsx e2e/ui-notifications-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const db = scriptClient(TEST_DB);
  const m = await db.member.findFirstOrThrow({ where: { email: "ui-notes@example.test" } });
  await db.member.update({ where: { id: m.id }, data: { mobile: null, studentId: null } });
  await db.student.deleteMany({ where: { email: "ui-notes@example.test" } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${out.match(/TOKEN:(\S+)/)![1]}\n`);
}
main();
