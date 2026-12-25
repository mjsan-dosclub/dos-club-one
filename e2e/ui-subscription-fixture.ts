import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Subscription design spec (board 96): the college admin session of ui-college-fixture, plus (PENDING=1) a renewal with 3 seats that waits for the admin's choice. Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-college-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  const ch = await db.chapter.findFirstOrThrow({ where: { name: "UI Sample College of Engineering" } });
  await db.chapterRenewal.deleteMany({ where: { chapterId: ch.id } });
  if (process.env.PENDING === "1") {
    const start = new Date(ch.endsOn.getTime() + 86_400_000);
    const end = new Date(start.getTime() + 363 * 86_400_000);
    await db.chapterRenewal.create({ data: { chapterId: ch.id, termStart: start, termEnd: end, seats: 3, amountDue: 3000, amountReceived: 3000, paidOn: new Date(), reference: "NEFT 000000", recordedBy: "ui-fixture", status: "PENDING" } });
  }
  // STATE (without a pending renewal): waiting = inside the last 60 days; active and complimentary = nothing due yet (DC-366).
  if (process.env.STATE) {
    const days = process.env.STATE === "waiting" ? 30 : 200;
    await db.chapter.update({ where: { id: ch.id }, data: { complimentary: process.env.STATE === "complimentary", endsOn: new Date(Date.now() + days * 86_400_000) } });
  }
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
