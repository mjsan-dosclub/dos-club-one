import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Push notifications design spec (board 36): the admin session plus three fake history rows. Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  await db.osfPushNotificationHistory.deleteMany({});
  const row = (title: string, type: string, at: string) => ({ title, body: `${title} body`, url: "/", type, sent_at: new Date(at) });
  await db.osfPushNotificationHistory.createMany({ data: [row("EP 20 starts now", "Automated", "2026-11-27T13:29:00Z"), row("EP 20 in 30 minutes", "Automated", "2026-11-27T13:00:00Z"), row("EP 21 announced", "Manual", "2026-11-20T11:30:00Z")] });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
