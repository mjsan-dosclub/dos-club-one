import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Chapter renewals design spec (boards 97, 98): the admin session, the default rate card, chapters in each state. Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  await db.billingSettings.update({ where: { id: 1 }, data: { studyingPrice: 1000 } });
  const names = ["Cr Active College", "Cr Grace College", "Cr Far College", "Cr Exception College"];
  await db.chapter.deleteMany({ where: { name: { in: names } } });
  const mk = (name: string, seats: number, start: number, end: number, accessUntil?: number) =>
    db.chapter.create({ data: { name, seats, startsOn: new Date(day(start)), endsOn: new Date(day(end)), accessUntil: accessUntil == null ? null : new Date(day(accessUntil)) } });
  const a = await mk(names[0]!, 75, -300, 30);
  await mk(names[1]!, 40, -370, -3);
  await mk(names[2]!, 60, -10, 354);
  await mk(names[3]!, 50, -400, -30, 10);
  await db.chapterNotice.create({ data: { chapterId: a.id, termEnd: a.endsOn, daysLeft: 30, bounced: true } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
