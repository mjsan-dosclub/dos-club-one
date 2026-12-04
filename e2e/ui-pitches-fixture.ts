import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Speaker pitches design spec (boards 30 and 30b): the admin session plus three fake enquiries (New, Contacted, in the trash). Prints TOKEN and PITCH (the first enquiry's id).
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  for (const [i, [key, label]] of ([["open_source", "Open Source"], ["cloud", "Cloud"]] as const).entries()) await db.osfDomains.upsert({ where: { key }, update: { label, is_active: true }, create: { key, label, sort: i, is_active: true } });
  await db.osfSpeakerApplications.deleteMany({ where: { id: { in: [900001, 900002, 900003] } } });
  const base = { abstract: "Plain text from the submission.", thank_you_status: "not_requested" };
  await db.osfSpeakerApplications.create({ data: { ...base, id: 900001, name: "Pitch A", email: "a@co.example.test", mobile_number: "+919000000011", role_company: "Engineer, Co A", speaker_role: "Engineer", company: "Co A", link: "https://linkedin.example.test/in/a", title: "Pitch A session", domain: "open_source", preferred_call_time: "5 PM–8 PM", preferred_fridays: [new Date("2026-12-12"), new Date("2026-12-19")], status: "new", created_at: new Date("2026-11-28T06:00:00Z"), updated_at: new Date("2026-11-29T06:00:00Z") } });
  await db.osfSpeakerApplications.create({ data: { ...base, id: 900002, name: "Pitch B", email: "b@co.example.test", role_company: "Lead, Co B", speaker_role: "Lead", company: "Co B", title: "Pitch B session", domain: "cloud", status: "contacted", created_at: new Date("2026-11-27T06:00:00Z") } });
  await db.osfSpeakerApplications.create({ data: { ...base, id: 900003, name: "Pitch C", email: "c@co.example.test", role_company: "Engineer, Co C", speaker_role: "Engineer", company: "Co C", title: "Pitch C session", status: "new", created_at: new Date("2026-11-20T06:00:00Z"), deleted_at: new Date("2026-11-28T06:00:00Z") } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\nPITCH:900001\n`);
}
main();
