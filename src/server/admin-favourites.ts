import "server-only";
import { db } from "@/lib/db";
import { menuEntries } from "@/app/(ops)/menu";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

// Sidebar favourites (SCOPE: "favourites", DC-090): each Super Admin pins menu entries; only entries that exist in the one menu registry can be pinned.
const known = () => new Set(menuEntries().map((e) => e.href));

/** The admin's pinned entries, in the order they were pinned; anything no longer in the menu is left out. */
export async function listFavourites(adminId: string): Promise<string[]> {
  const rows = await db.adminFavourite.findMany({ where: { adminId }, orderBy: { createdAt: "asc" }, select: { href: true } });
  const ok = known();
  return rows.map((r) => r.href).filter((h) => ok.has(h));
}

/** Pins or unpins one entry; returns whether it is pinned now. */
export async function toggleFavourite(actor: SessionAdmin, href: string): Promise<boolean> {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can use favourites");
  if (!known().has(href)) throw new HttpError(400, "That menu entry does not exist.");
  const where = { adminId_href: { adminId: actor.id, href } };
  if (await db.adminFavourite.findUnique({ where })) { await db.adminFavourite.delete({ where }); return false; }
  await db.adminFavourite.create({ data: { adminId: actor.id, href } }).catch(() => undefined); // two quick clicks: the second finds it already there
  return true;
}
