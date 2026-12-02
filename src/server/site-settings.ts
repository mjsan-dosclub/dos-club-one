import "server-only";
import { db } from "@/lib/db";
import { domainKey } from "@/lib/domains";
import { clubStatsSchema, domainLabelSchema, domainUpdateSchema } from "@/lib/validation/site-settings";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Site settings and Domains (M4, OSF v2-routes.js /site-settings and /domains). Super Admin only; every change is audited.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can change site settings");
};

export type ClubStat = { label: string; value: string };

export async function getClubStats(actor: SessionAdmin): Promise<ClubStat[]> {
  requireSuper(actor);
  const row = await db.osfSiteSettings.findUnique({ where: { key: "club_stats" } });
  return Array.isArray(row?.value) ? (row!.value as ClubStat[]) : [];
}

export async function saveClubStats(actor: SessionAdmin, raw: unknown, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  const value = parseOrThrow(clubStatsSchema, raw);
  await db.$transaction(async (tx) => {
    const before = await tx.osfSiteSettings.findUnique({ where: { key: "club_stats" } });
    await tx.osfSiteSettings.upsert({ where: { key: "club_stats" }, create: { key: "club_stats", value }, update: { value, updated_at: new Date() } });
    await audit(tx, { actorId: actor.id, action: "site_settings.club_stats", entity: "site_settings", entityId: "club_stats", before: before?.value, after: value, ...meta });
  });
}

export type DomainRow = { key: string; label: string; sort: number; is_active: boolean; speaker_count: number; episode_count: number };

export async function listDomains(actor: SessionAdmin): Promise<DomainRow[]> {
  requireSuper(actor);
  const rows = await db.osfDomains.findMany({ orderBy: [{ sort: "asc" }, { label: "asc" }] });
  return Promise.all(rows.map(async (d) => ({
    key: d.key, label: d.label, sort: d.sort, is_active: d.is_active,
    speaker_count: await db.osfSpeakers.count({ where: { domains: { has: d.key } } }),
    episode_count: await db.osfEpisodes.count({ where: { domain: d.key } }),
  })));
}

const duplicate = (e: unknown): never => {
  if ((e as { code?: string }).code === "P2002") throw new HttpError(409, "A domain with this name already exists.");
  throw e;
};

export async function addDomain(actor: SessionAdmin, rawLabel: unknown, meta: Meta = {}): Promise<{ key: string; label: string }> {
  requireSuper(actor);
  const label = parseOrThrow(domainLabelSchema, rawLabel);
  const key = domainKey(label);
  if (!key) throw new HttpError(422, "Use letters or numbers in the domain name.");
  if (await db.osfDomains.findFirst({ where: { label: { equals: label, mode: "insensitive" } } })) throw new HttpError(409, "A domain with this name already exists.");
  return db.$transaction(async (tx) => {
    const max = await tx.osfDomains.aggregate({ _max: { sort: true } });
    const d = await tx.osfDomains.create({ data: { key, label, sort: (max._max.sort ?? 0) + 1 } }).catch(duplicate);
    await audit(tx, { actorId: actor.id, action: "domain.create", entity: "domain", entityId: d.key, after: { label: d.label }, ...meta });
    return { key: d.key, label: d.label };
  });
}

/** Rename or hide. The key never changes, so speakers, episodes and tips keep their links. */
export async function updateDomain(actor: SessionAdmin, key: string, raw: unknown, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  const v = parseOrThrow(domainUpdateSchema, raw);
  const clash = await db.osfDomains.findFirst({ where: { label: { equals: v.label, mode: "insensitive" }, key: { not: key } } });
  if (clash) throw new HttpError(409, "A domain with this name already exists.");
  await db.$transaction(async (tx) => {
    const before = await tx.osfDomains.findUnique({ where: { key } });
    if (!before) throw new HttpError(404, "Domain not found.");
    await tx.osfDomains.update({ where: { key }, data: { label: v.label, is_active: v.is_active } });
    await audit(tx, { actorId: actor.id, action: "domain.update", entity: "domain", entityId: key, before: { label: before.label, is_active: before.is_active }, after: v, ...meta });
  });
}
