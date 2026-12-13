import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";
import { freeEpisodes } from "./episode-clean";

// Run with tsx by the Tips design spec (board 35): the admin session plus two fake tips with an episode, speaker and domain. Prints TOKEN, TIP (the first tip's id).
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  for (const [i, [key, label]] of ([["open_source", "Open Source"], ["cloud", "Cloud"]] as const).entries()) await db.osfDomains.upsert({ where: { key }, update: { label, is_active: true }, create: { key, label, sort: i, is_active: true } });
  await db.osfTips.deleteMany({ where: { id: { in: [900001, 900002] } } });
  await freeEpisodes(db, { numbers: [19, 20], exceptIds: [900019, 900020] }); // another spec may hold these numbers under its own ids
  const ep = async (id: number, n: number) => db.osfEpisodes.upsert({ where: { id }, update: { episode_number: n, is_test: false }, create: { id, episode_number: n, title: `Tips episode ${n}` } });
  const e20 = await ep(900020, 20), e19 = await ep(900019, 19);
  const sa = await db.osfSpeakers.upsert({ where: { id: 900001 }, update: { name: "Sample Speaker" }, create: { id: 900001, name: "Sample Speaker" } });
  const sb = await db.osfSpeakers.upsert({ where: { id: 900002 }, update: { name: "Speaker B" }, create: { id: 900002, name: "Speaker B" } });
  await db.osfTips.create({ data: { id: 900001, text: "Read the tests before the code.", episode_id: e20.id, speaker_id: sa.id, domain: "open_source", is_tip_of_week: true, published_at: new Date("2026-11-27T06:00:00Z"), created_at: new Date("2026-11-27T06:00:00Z") } });
  await db.osfTips.create({ data: { id: 900002, text: "Make small pull requests.", episode_id: e19.id, speaker_id: sb.id, domain: "cloud", is_tip_of_week: false, published_at: new Date("2026-11-20T06:00:00Z"), created_at: new Date("2026-11-20T06:00:00Z") } });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\nTIP:900001\n`);
}
main();
