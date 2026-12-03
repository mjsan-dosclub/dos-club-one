// One-time cleanup (owner order, 4 Dec 2026): delete every hackathon that came in by bulk upload (source BULK, any state),
// because their images are missing. Rewards, saves and team requests of those events go with them (cascade).
// Run by the owner against the live database: npx tsx scripts/delete-bulk-hackathons.ts          (counts only)
//                                              npx tsx scripts/delete-bulk-hackathons.ts --yes    (deletes)
import { scriptClient } from "../prisma/client-for-scripts";

type Db = Pick<ReturnType<typeof scriptClient>, "hackathonEvent">;

export async function deleteBulkHackathons(db: Db, yes: boolean) {
  const found = await db.hackathonEvent.count({ where: { source: "BULK" } });
  if (!yes || found === 0) return { found, deleted: 0 };
  const r = await db.hackathonEvent.deleteMany({ where: { source: "BULK" } });
  return { found, deleted: r.count };
}

async function main() {
  const yes = process.argv.includes("--yes");
  const db = scriptClient();
  const r = await deleteBulkHackathons(db, yes);
  console.log(yes ? `Deleted ${r.deleted} of ${r.found} bulk-imported hackathons.` : `${r.found} bulk-imported hackathons would be deleted. Run again with --yes to delete them.`);
  await db.$disconnect();
}

if (process.argv[1]?.endsWith("delete-bulk-hackathons.ts")) main();
