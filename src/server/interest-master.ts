import "server-only";
import { db } from "@/lib/db";
import { interestSchema } from "@/lib/validation/zing";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Interest master (canvas 76, DC-100, DC-101): the lists students pick from and follow. Super Admin only; every change goes to the Audit log.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage interests");
};
const keyOf = (s: string) => s.trim().toLowerCase();

export type MasterRow = { id: string; group: string; name: string; active: boolean; following: number; tagged: number };
export async function interestMaster(actor: SessionAdmin): Promise<{ rows: MasterRow[]; tags: { id: string; name: string; hackathons: number }[] }> {
  requireSuper(actor);
  const [list, events, tags] = await Promise.all([
    db.interest.findMany({ orderBy: [{ group: "asc" }, { createdAt: "asc" }, { name: "asc" }], include: { _count: { select: { members: true } } } }),
    db.hackathonEvent.findMany({ where: { state: "APPROVED" }, select: { title: true, description: true } }),
    db.scraperTag.findMany({ where: { state: "NEW" }, orderBy: { createdAt: "asc" } }),
  ]);
  const texts = events.map((e) => `${e.title} ${e.description ?? ""}`.toLowerCase());
  return {
    rows: list.map((i) => ({ id: i.id, group: i.group, name: i.name, active: i.active, following: i._count.members, tagged: texts.filter((t) => t.includes(i.name.toLowerCase())).length })),
    tags: tags.map((t) => ({ id: t.id, name: t.name, hackathons: t.hackathons })),
  };
}

export async function addInterest(actor: SessionAdmin, raw: unknown, meta: Meta = {}) {
  requireSuper(actor);
  const v = parseOrThrow(interestSchema, raw);
  if (await db.interest.findUnique({ where: { group_nameKey: { group: v.group, nameKey: keyOf(v.name) } } })) throw new HttpError(422, "That interest is already in this group.");
  await db.$transaction(async (tx) => {
    const i = await tx.interest.create({ data: { group: v.group, name: v.name, nameKey: keyOf(v.name), description: v.description ?? null } });
    await audit(tx, { actorId: actor.id, action: "interest.add", entity: "interest", entityId: i.id, after: { group: v.group, name: v.name }, ...meta });
  });
}

export async function renameInterest(actor: SessionAdmin, id: string, name: string, meta: Meta = {}) {
  requireSuper(actor);
  const v = parseOrThrow(interestSchema.pick({ name: true }), { name });
  await db.$transaction(async (tx) => {
    const cur = await tx.interest.findUnique({ where: { id } });
    if (!cur) throw new HttpError(404, "Interest not found");
    if (await tx.interest.findFirst({ where: { group: cur.group, nameKey: keyOf(v.name), id: { not: id } } })) throw new HttpError(422, "That interest is already in this group.");
    await tx.interest.update({ where: { id }, data: { name: v.name, nameKey: keyOf(v.name) } });
    await audit(tx, { actorId: actor.id, action: "interest.rename", entity: "interest", entityId: id, before: { name: cur.name }, after: { name: v.name }, ...meta });
  });
}

export async function setInterestActive(actor: SessionAdmin, id: string, active: boolean, meta: Meta = {}) {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    const cur = await tx.interest.findUnique({ where: { id }, select: { id: true, active: true } });
    if (!cur) throw new HttpError(404, "Interest not found");
    await tx.interest.update({ where: { id }, data: { active } });
    await audit(tx, { actorId: actor.id, action: active ? "interest.show" : "interest.hide", entity: "interest", entityId: id, before: { active: cur.active }, after: { active }, ...meta });
  });
}

/** Merge moves everyone who follows the first interest to the second, then removes the first. Same group only. */
export async function mergeInterest(actor: SessionAdmin, fromId: string, intoId: string, meta: Meta = {}) {
  requireSuper(actor);
  if (fromId === intoId) throw new HttpError(422, "Choose a different interest to merge into.");
  await db.$transaction(async (tx) => {
    const [a, b] = await Promise.all([tx.interest.findUnique({ where: { id: fromId } }), tx.interest.findUnique({ where: { id: intoId } })]);
    if (!a || !b) throw new HttpError(404, "Interest not found");
    if (a.group !== b.group) throw new HttpError(422, "Merge only within the same group.");
    const followers = await tx.memberInterest.findMany({ where: { interestId: fromId }, select: { memberId: true } });
    if (followers.length) await tx.memberInterest.createMany({ data: followers.map((f) => ({ memberId: f.memberId, interestId: intoId })), skipDuplicates: true });
    await tx.scraperTag.updateMany({ where: { interestId: fromId }, data: { interestId: intoId } });
    await tx.interest.delete({ where: { id: fromId } });
    await audit(tx, { actorId: actor.id, action: "interest.merge", entity: "interest", entityId: intoId, before: { merged: a.name }, after: { into: b.name, moved: followers.length }, ...meta });
  });
}

/** A new tag from a scraper: map it to an interest, add it as a new interest, or ignore it. Only a Super Admin does this (DC-101). */
export async function resolveScraperTag(actor: SessionAdmin, id: string, action: "map" | "add" | "ignore", interestId: string | undefined, meta: Meta = {}) {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    const t = await tx.scraperTag.findFirst({ where: { id, state: "NEW" } });
    if (!t) throw new HttpError(404, "Tag not found");
    let mapped: string | null = null;
    if (action === "map") {
      if (!interestId || !(await tx.interest.findUnique({ where: { id: interestId }, select: { id: true } }))) throw new HttpError(422, "Choose an interest to map it to.");
      mapped = interestId;
    } else if (action === "add") {
      const key = keyOf(t.name);
      const i = (await tx.interest.findUnique({ where: { group_nameKey: { group: "THEME", nameKey: key } } })) ?? (await tx.interest.create({ data: { group: "THEME", name: t.name, nameKey: key } }));
      mapped = i.id;
    }
    await tx.scraperTag.update({ where: { id }, data: { state: action === "map" ? "MAPPED" : action === "add" ? "ADDED" : "IGNORED", interestId: mapped } });
    await audit(tx, { actorId: actor.id, action: `scraper_tag.${action}`, entity: "scraper_tag", entityId: id, after: { tag: t.name, interestId: mapped }, ...meta });
  });
}
