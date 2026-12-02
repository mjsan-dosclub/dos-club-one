import "server-only";
import { db } from "@/lib/db";
import { byText, like, paginate, type Page } from "@/lib/list";
import { toCsv } from "@/lib/csv-export";
import { tipListSchema, tipSchema } from "@/lib/validation/tip";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Tips (M4, OSF TipsAdminPage and v2-routes.js /tips). Only published tips reach the website; marking a tip of the week clears the previous one.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage tips");
};

export type TipRow = {
  id: number; text: string; episode_id: number | null; episode_number: number | null; speaker_id: number | null; speaker_name: string | null; domain: string | null;
  is_tip_of_week: boolean; published_at: string | null; created_at: string;
};

const rowsOf = async (): Promise<TipRow[]> => {
  const tips = await db.osfTips.findMany({ include: { episodes: { select: { episode_number: true } }, speakers: { select: { name: true } } } });
  return tips.map((t) => ({
    id: t.id, text: t.text, episode_id: t.episode_id, episode_number: t.episodes?.episode_number ?? null, speaker_id: t.speaker_id, speaker_name: t.speakers?.name ?? null,
    domain: t.domain, is_tip_of_week: t.is_tip_of_week, published_at: t.published_at?.toISOString() ?? null, created_at: t.created_at.toISOString(),
  }));
};

export async function listTips(actor: SessionAdmin, rawQuery: unknown): Promise<Page<TipRow>> {
  requireSuper(actor);
  const q = tipListSchema.parse(rawQuery);
  let rows = (await rowsOf()).filter((t) =>
    (!q.search || like(t.text, q.search) || like(t.speaker_name, q.search)) && (!q.domain || t.domain === q.domain) &&
    (!q.status || (q.status === "published") === (t.published_at !== null)) && (!q.week || t.is_tip_of_week));
  const cmp: Record<string, (a: TipRow, b: TipRow) => number> = {
    created_desc: (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id, created_asc: (a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id,
    text: (a, b) => byText(a.text, b.text) || a.id - b.id, text_desc: (a, b) => byText(b.text, a.text) || b.id - a.id,
    published_desc: (a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? "") || b.id - a.id,
  };
  rows = [...rows].sort(cmp[q.sort ?? "created_desc"]!);
  return { data: paginate(rows, q.page, q.page_size), total: rows.length, page: q.page, page_size: q.page_size };
}

export async function tipsCsv(actor: SessionAdmin, rawQuery: unknown): Promise<string> {
  const base = { ...(rawQuery as object), page_size: 50 };
  const first = await listTips(actor, { ...base, page: 1 });
  const rows = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / 50); page++) rows.push(...(await listTips(actor, { ...base, page })).data);
  return toCsv(["Tip", "Episode", "Speaker", "Domain", "Tip of the week", "Status", "Published at", "Created at"],
    rows.map((t) => [t.text, t.episode_number ?? "", t.speaker_name ?? "", t.domain ?? "", t.is_tip_of_week ? "Yes" : "No", t.published_at ? "Published" : "Draft", t.published_at ?? "", t.created_at]));
}

export async function getTip(actor: SessionAdmin, id: number): Promise<TipRow | null> {
  requireSuper(actor);
  return (await rowsOf()).find((t) => t.id === id) ?? null;
}

/** Choices for the form: episodes (real ones), speakers, and the domains (hidden ones only when this tip already uses them). */
export async function tipChoices(actor: SessionAdmin, currentDomain?: string | null) {
  requireSuper(actor);
  const [episodes, speakers, domains] = await Promise.all([
    db.osfEpisodes.findMany({ where: { is_test: false, episode_number: { not: null } }, orderBy: { episode_number: "desc" }, select: { id: true, episode_number: true, title: true } }),
    db.osfSpeakers.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.osfDomains.findMany({ where: { OR: [{ is_active: true }, ...(currentDomain ? [{ key: currentDomain }] : [])] }, orderBy: [{ sort: "asc" }, { label: "asc" }], select: { key: true, label: true } }),
  ]);
  return { episodes, speakers, domains };
}

export async function saveTip(actor: SessionAdmin, id: number | null, raw: unknown, meta: Meta = {}): Promise<{ id: number }> {
  requireSuper(actor);
  const v = parseOrThrow(tipSchema, raw);
  if (v.domain && !(await db.osfDomains.findUnique({ where: { key: v.domain } }))) throw new HttpError(422, "Choose a valid domain.");
  return db.$transaction(async (tx) => {
    const existing = id === null ? null : await tx.osfTips.findUnique({ where: { id } });
    if (id !== null && !existing) throw new HttpError(404, "Tip not found.");
    if (v.episode_id && !(await tx.osfEpisodes.findUnique({ where: { id: v.episode_id } }))) throw new HttpError(422, "The linked episode or speaker does not exist.");
    if (v.speaker_id && !(await tx.osfSpeakers.findUnique({ where: { id: v.speaker_id } }))) throw new HttpError(422, "The linked episode or speaker does not exist.");
    // A tip keeps its first publish time while it stays published (OSF).
    const published_at = v.published ? existing?.published_at ?? new Date() : null;
    if (v.is_tip_of_week) await tx.osfTips.updateMany({ where: { is_tip_of_week: true, ...(id !== null ? { id: { not: id } } : {}) }, data: { is_tip_of_week: false } });
    const data = { text: v.text, episode_id: v.episode_id, speaker_id: v.speaker_id, domain: v.domain, is_tip_of_week: v.is_tip_of_week, published_at };
    const t = id === null ? await tx.osfTips.create({ data }) : await tx.osfTips.update({ where: { id }, data: { ...data, updated_at: new Date() } });
    await audit(tx, { actorId: actor.id, action: id === null ? "tip.create" : "tip.update", entity: "tip", entityId: String(t.id), after: { published: !!published_at, tip_of_week: v.is_tip_of_week }, ...meta });
    return { id: t.id };
  });
}

export async function deleteTip(actor: SessionAdmin, id: number, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    const t = await tx.osfTips.findUnique({ where: { id } });
    if (!t) throw new HttpError(404, "Tip not found.");
    await tx.osfTips.delete({ where: { id } });
    await audit(tx, { actorId: actor.id, action: "tip.delete", entity: "tip", entityId: String(id), before: { text: t.text.slice(0, 80) }, ...meta });
  });
}
