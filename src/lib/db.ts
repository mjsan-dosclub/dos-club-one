import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { poolConfig } from "@/lib/db-config";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg(poolConfig(connectionString)) });
}

// Created on first use, not on import: `next build` loads every route module to collect page data, and a build has no database (DC-228).
// The first query without DATABASE_URL still fails with the same message.
function client(): PrismaClient {
  return (globalForPrisma.prisma ??= createClient()); // one client per server instance (dev hot reload and warm serverless invocations)
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_t, prop) {
    const c = client();
    const v = Reflect.get(c, prop, c);
    return typeof v === "function" ? v.bind(c) : v;
  },
  has: (_t, prop) => Reflect.has(client(), prop),
});
