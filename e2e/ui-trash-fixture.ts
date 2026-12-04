import { execSync } from "node:child_process";
import { scriptClient } from "../prisma/client-for-scripts";

// Run with tsx by the Event trash design spec (board 38): the admin session and two trashed events (snapshots are empty; the page only lists them). Prints TOKEN.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

async function main() {
  const out = execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const token = out.match(/TOKEN:(\S+)/)![1]!;
  const db = scriptClient(TEST_DB);
  await db.osfEpisodeTrash.deleteMany({});
  await db.osfEpisodeTrash.createMany({ data: [
    { id: "00000000-0000-4000-8000-000000000022", episode_id: 900022, episode_number: 22, title: "Sample draft event", snapshot: {}, deleted_at: new Date("2026-11-28T06:00:00Z") },
    { id: "00000000-0000-4000-8000-000000000002", episode_id: 900002, episode_number: 2, title: "Test event", snapshot: {}, deleted_at: new Date("2026-11-25T06:00:00Z") },
  ] });
  await db.$disconnect();
  process.stdout.write(`TOKEN:${token}\n`);
}
main();
