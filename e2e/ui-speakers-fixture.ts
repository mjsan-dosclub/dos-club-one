import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Speakers design spec (boards 29 and 29b): the admin fixture's session plus three fake speakers and four domains. Prints TOKEN and SPEAKER (the first speaker's id). Fake data only.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  const keep = ["open_source", "cloud", "data_and_analytics", "digital_skills"]; // the page lists every active domain: drop what other specs added
  await db.osfDomains.deleteMany({ where: { key: { notIn: keep } } }).catch(() => db.osfDomains.updateMany({ where: { key: { notIn: keep } }, data: { is_active: false } }));
  for (const [i, [key, label]] of ([["open_source", "Open Source"], ["cloud", "Cloud"], ["data_and_analytics", "Data and Analytics"], ["digital_skills", "Digital Skills"]] as const).entries())
    await db.osfDomains.upsert({ where: { key }, update: { label, is_active: true, sort: i }, create: { key, label, sort: i, is_active: true } });
  await db.osfSpeakers.deleteMany({ where: { OR: [{ id: { in: [900001, 900002, 900003] } }, { name: { in: ["Sample Speaker", "Speaker B", "Speaker C"] } }] } }); // high ids: the OSF picture list never matches them
  const rows = [
    { honorific: "Mr.", name: "Sample Speaker", designation: "Software Engineer", company: "Sample Co", domains: ["open_source", "cloud"], is_featured: true, is_published: true },
    { honorific: "Dr.", name: "Speaker B", designation: "Engineering Lead", company: "Co B", domains: ["data_and_analytics"], is_featured: true, is_published: true },
    { honorific: null, name: "Speaker C", designation: "Recruiter", company: "Co C", domains: ["digital_skills"], is_featured: false, is_published: false },
  ];
  let first = 0;
  for (const [i, r] of rows.entries()) { const s = await db.osfSpeakers.create({ data: { id: 900001 + i, ...r } }); if (!first) first = s.id; }
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\nSPEAKER:${first}\n`);
}
main();
