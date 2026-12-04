import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Site settings design spec (board 37): the admin session, two club numbers and three domains. Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  const value = [{ value: "6000+", label: "in the DOS community" }, { value: "20", label: "episodes so far" }];
  await db.osfSiteSettings.upsert({ where: { key: "club_stats" }, create: { key: "club_stats", value }, update: { value } });
  const keep = ["open_source", "cloud", "data_and_analytics"];
  await db.osfDomains.deleteMany({ where: { key: { notIn: keep } } }).catch(() => db.osfDomains.updateMany({ where: { key: { notIn: keep } }, data: { sort: 99 } }));
  for (const [i, [key, label]] of ([["open_source", "Open Source"], ["cloud", "Cloud"], ["data_and_analytics", "Data and Analytics"]] as const).entries()) await db.osfDomains.upsert({ where: { key }, update: { label, is_active: true, sort: i }, create: { key, label, sort: i, is_active: true } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
