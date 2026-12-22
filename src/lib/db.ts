import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { poolConfig } from "@/lib/db-config";

// DC-363: some pictures are stored inside the row (DC-116). Reading them with every list made the database send gigabytes, so no query returns
// these columns unless it asks: `omit: { photo_url: false }` or a `select` that names the column.
export const PICTURE_COLUMNS = {
  osfEpisodes: { presenter_photo_url: true, cover_photo_url: true, past_cover_photo_url: true },
  osfSpeakers: { photo_url: true },
  osfHallOfFame: { photo_url: true },
  hackathonEvent: { bannerUrl: true },
} as const;
type Db = PrismaClient<never, typeof PICTURE_COLUMNS>;

const globalForPrisma = globalThis as unknown as { prisma?: Db };

function createClient(): Db {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg(poolConfig(connectionString)), omit: PICTURE_COLUMNS });
}

// Created on first use, not on import: `next build` loads every route module to collect page data, and a build has no database (DC-228).
// The first query without DATABASE_URL still fails with the same message.
function client(): Db {
  return (globalForPrisma.prisma ??= createClient()); // one client per server instance (dev hot reload and warm serverless invocations)
}

export const db: Db = new Proxy({} as Db, {
  get(_t, prop) {
    const c = client();
    const v = Reflect.get(c, prop, c);
    return typeof v === "function" ? v.bind(c) : v;
  },
  has: (_t, prop) => Reflect.has(client(), prop),
});
