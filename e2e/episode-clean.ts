import type { scriptClient } from "../prisma/client-for-scripts";

type Db = ReturnType<typeof scriptClient>;

/**
 * Frees episode numbers and titles a spec needs. The specs share one test database and each fixture sets up its own episodes, so a number or title
 * a previous spec left behind (under another id) would stop the next fixture with a unique-constraint error.
 * Rows that point at the old episodes are removed first; episode speakers, hall of fame and tips follow by cascade or are cleared by the database.
 */
export async function freeEpisodes(db: Db, by: { numbers?: number[]; titles?: string[]; exceptIds?: number[] }) {
  const or = [...(by.numbers?.length ? [{ episode_number: { in: by.numbers } }] : []), ...(by.titles?.length ? [{ title: { in: by.titles } }] : [])];
  if (!or.length) return;
  const old = await db.osfEpisodes.findMany({ where: { OR: or, ...(by.exceptIds?.length ? { id: { notIn: by.exceptIds } } : {}) }, select: { id: true } });
  const ids = old.map((e) => e.id);
  if (!ids.length) return;
  const episode_id = { in: ids };
  await db.osfAttendanceAudit.deleteMany({ where: { episode_id } });
  await db.osfAttendanceParticipants.deleteMany({ where: { episode_id } });
  await db.osfAttendanceTasks.deleteMany({ where: { episode_id } });
  await db.osfAttendanceSyncs.deleteMany({ where: { episode_id } });
  await db.osfEpisodeRegistrations.deleteMany({ where: { episode_id } });
  await db.osfInviteCampaigns.deleteMany({ where: { episode_id } });
  await db.osfEpisodes.deleteMany({ where: { id: { in: ids } } });
}
