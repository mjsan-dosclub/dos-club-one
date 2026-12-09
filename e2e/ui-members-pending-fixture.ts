import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Members-not-listed spec (DC-241): the Super Admin session plus three fake members with no Student record. Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mp-fixture-" } } });
  const mk = (n: number, name: string, extra: Record<string, unknown> = {}) => db.member.create({ data: { name, email: `mp-fixture-${n}@example.test`, emailKey: `mp-fixture-${n}@example.test`, status: "ACTIVE", ...extra } });
  await mk(1, "Mp Not Registered");
  await mk(2, "Mp Half Done", { registeredAt: new Date(), mobile: "9000055501" });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
