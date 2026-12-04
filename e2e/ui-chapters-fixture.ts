import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Chapters design spec (board 39): the admin session and three fake college chapters (active, not started, in grace). Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000 + 19_800_000).toISOString().slice(0, 10);

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  const names = ["Ch Sample College of Engineering", "Ch Other College", "Ch Old College"];
  await db.chapter.deleteMany({ where: { name: { in: names } } });
  const mk = (name: string, seats: number, start: number, end: number) => db.chapter.create({ data: { name, seats, startsOn: new Date(day(start)), endsOn: new Date(day(end)) } });
  await mk(names[0]!, 75, -100, 264);
  await mk(names[1]!, 50, 40, 404);
  await mk(names[2]!, 60, -368, -3);
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
