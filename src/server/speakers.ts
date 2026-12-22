import "server-only";
import { speakerPictures } from "./stored-pictures";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { byText, like, paginate, type Page } from "@/lib/list";
import { toCsv } from "@/lib/csv-export";
import { speakerListSchema, speakerSchema } from "@/lib/validation/speaker";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { presenterFields } from "./events";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Speakers (M4, OSF SpeakersAdminPage and v2-routes.js /speakers). One record per speaker; a change here updates the presenter on every linked event.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage speakers");
};

export type SpeakerRow = {
  id: number; name: string; honorific: string | null; designation: string | null; company: string | null; bio: string | null; photo_url: string | null; linkedin_url: string | null;
  domains: string[]; domain_labels: string[]; is_published: boolean; is_featured: boolean; episodes: number; updated_at: string;
};

const rowsOf = async (): Promise<SpeakerRow[]> => {
  const pictures = await speakerPictures(); // the link, or a marker for a stored picture
  const [speakers, domains] = await Promise.all([
    db.osfSpeakers.findMany({ include: { _count: { select: { episode_speakers: true } } } }),
    db.osfDomains.findMany({ select: { key: true, label: true } }),
  ]);
  const label = new Map(domains.map((d) => [d.key, d.label]));
  return speakers.map((s) => ({
    id: s.id, name: s.name, honorific: s.honorific, designation: s.designation, company: s.company, bio: s.bio, photo_url: pictures.get(s.id) ?? null, linkedin_url: s.linkedin_url,
    domains: s.domains, domain_labels: s.domains.map((k) => label.get(k) ?? k), is_published: s.is_published, is_featured: s.is_featured, episodes: s._count.episode_speakers, updated_at: s.updated_at.toISOString(),
  }));
};

export async function listSpeakers(actor: SessionAdmin, rawQuery: unknown): Promise<Page<SpeakerRow>> {
  requireSuper(actor);
  const q = speakerListSchema.parse(rawQuery);
  let rows = (await rowsOf()).filter((s) =>
    (!q.search || like(s.name, q.search) || like(s.company, q.search) || like(s.designation, q.search)) && (!q.domain || s.domains.includes(q.domain)) &&
    (!q.status || (q.status === "shown") === s.is_published) && (!q.featured || s.is_featured));
  const cmp: Record<string, (a: SpeakerRow, b: SpeakerRow) => number> = {
    name: (a, b) => byText(a.name, b.name) || a.id - b.id, name_desc: (a, b) => byText(b.name, a.name) || b.id - a.id,
    updated_desc: (a, b) => b.updated_at.localeCompare(a.updated_at) || b.id - a.id, updated_asc: (a, b) => a.updated_at.localeCompare(b.updated_at) || a.id - b.id,
  };
  rows = [...rows].sort(cmp[q.sort ?? "name"]!);
  return { data: paginate(rows, q.page, q.page_size), total: rows.length, page: q.page, page_size: q.page_size };
}

export async function speakersCsv(actor: SessionAdmin, rawQuery: unknown): Promise<string> {
  const base = { ...(rawQuery as object), page_size: 50 };
  const first = await listSpeakers(actor, { ...base, page: 1 });
  const rows = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / 50); page++) rows.push(...(await listSpeakers(actor, { ...base, page })).data);
  return toCsv(["Name", "Honorific", "Designation", "Company", "Domains", "LinkedIn", "Website", "Featured", "Episodes", "Updated at"],
    rows.map((s) => [s.name, s.honorific ?? "", s.designation ?? "", s.company ?? "", s.domain_labels.join("; "), s.linkedin_url ?? "", s.is_published ? "Shown" : "Hidden", s.is_featured ? "Yes" : "No", s.episodes, s.updated_at]));
}

export async function getSpeaker(actor: SessionAdmin, id: number): Promise<SpeakerRow | null> {
  requireSuper(actor);
  const row = (await rowsOf()).find((s) => s.id === id);
  if (!row) return null;
  // The edit form posts its picture back, so it needs the real one, not the marker.
  const own = await db.osfSpeakers.findUnique({ where: { id }, select: { photo_url: true } });
  return { ...row, photo_url: own?.photo_url ?? null };
}

/** Domain choices for the form: the shown domains, plus any hidden one this speaker already has. */
export async function speakerDomainChoices(actor: SessionAdmin, current: string[] = []) {
  requireSuper(actor);
  return db.osfDomains.findMany({ where: { OR: [{ is_active: true }, { key: { in: current } }] }, orderBy: [{ sort: "asc" }, { label: "asc" }], select: { key: true, label: true } });
}

const NAME_TAKEN = "A speaker with this name already exists.";

export async function saveSpeaker(actor: SessionAdmin, id: number | null, raw: unknown, meta: Meta = {}): Promise<{ id: number }> {
  requireSuper(actor);
  const v = parseOrThrow(speakerSchema, raw);
  const domains = [...new Set(v.domains)];
  if (domains.length && (await db.osfDomains.count({ where: { key: { in: domains } } })) !== domains.length) throw new HttpError(422, "Choose valid domains.");
  try {
    return await db.$transaction(async (tx) => {
      const clash = await tx.osfSpeakers.findFirst({ where: { name: { equals: v.name, mode: "insensitive" }, ...(id !== null ? { id: { not: id } } : {}) }, select: { id: true } });
      if (clash) throw new HttpError(409, NAME_TAKEN);
      const data = { name: v.name, honorific: v.honorific, designation: v.designation, company: v.company, bio: v.bio, linkedin_url: v.linkedin_url, domains, is_published: v.is_published, ...(v.photo_url !== undefined ? { photo_url: v.photo_url } : {}) };
      let speakerId: number;
      if (id === null) {
        speakerId = (await tx.osfSpeakers.create({ data })).id;
      } else {
        if (!(await tx.osfSpeakers.findUnique({ where: { id }, select: { id: true } }))) throw new HttpError(404, "Speaker not found.");
        await tx.osfSpeakers.update({ where: { id }, data: { ...data, updated_at: new Date() } });
        speakerId = id;
        // Every event that lists this speaker shows the new name, role and photo.
        const linked = await tx.osfEpisodeSpeakers.findMany({ where: { speaker_id: id }, select: { episode_id: true } });
        for (const { episode_id } of linked) {
          const list = await tx.osfEpisodeSpeakers.findMany({ where: { episode_id }, orderBy: { sort: "asc" }, include: { speakers: { omit: { photo_url: false } } } });
          await tx.osfEpisodes.update({ where: { id: episode_id }, data: presenterFields(list.map((l) => l.speakers)) });
        }
      }
      await audit(tx, { actorId: actor.id, action: id === null ? "speaker.create" : "speaker.update", entity: "speaker", entityId: String(speakerId), after: { name: v.name, published: v.is_published }, ...meta });
      return { id: speakerId };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new HttpError(409, NAME_TAKEN);
    throw e;
  }
}

/** The star on the list: featured speakers come first on the website home page. Does not change the updated time. */
export async function setSpeakerFeatured(actor: SessionAdmin, id: number, featured: boolean, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    if (!(await tx.osfSpeakers.findUnique({ where: { id }, select: { id: true } }))) throw new HttpError(404, "Speaker not found.");
    await tx.osfSpeakers.update({ where: { id }, data: { is_featured: featured } });
    await audit(tx, { actorId: actor.id, action: "speaker.feature", entity: "speaker", entityId: String(id), after: { featured }, ...meta });
  });
}
