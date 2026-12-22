import "server-only";
import { PHOTO_MAX_CHARS, PHOTO_MESSAGE, isStoredPhoto } from "@/lib/media";
import { db } from "@/lib/db";
import { z } from "zod";
import { audit } from "./audit";
import { attendanceReport } from "./event-attendance";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

// Hall of fame for one event (OSF hall-of-fame.js): three students celebrated per episode. The system only suggests; the admin confirms each winner and
// the student's agreement to be featured must be ticked before anything can be shown on the website. Super Admin only.
type Meta = { ip?: string; userAgent?: string | null };
export const AWARDS = { first_to_register: "First to register", stayed_longest: "Stayed the longest", most_interactive: "Interacted the most" } as const;
export type AwardKey = keyof typeof AWARDS;

function requireSuperAdmin(a: SessionAdmin) {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage the hall of fame");
}
const award = (v: string): AwardKey => {
  if (!Object.hasOwn(AWARDS, v)) throw new HttpError(400, "Choose a valid award.");
  return v as AwardKey;
};

const blank = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());
const saveSchema = z.object({
  registration_id: z.coerce.number().int().positive().nullable().optional(),
  display_name: z.string().trim().min(1, "Name is required.").max(120, "Name must be 120 characters or fewer."),
  college: blank(160), stat: blank(80),
  // The photo comes from the picture upload (https link). Not sent: keep. Empty: remove.
  photo_url: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(PHOTO_MAX_CHARS).refine(isStoredPhoto, PHOTO_MESSAGE).nullable().optional()),
  consent_confirmed: z.boolean().default(false), is_published: z.boolean().default(false),
});

// "24 Oct, 9:12 AM" in India time, built from parts so the AM/PM case does not depend on the server's ICU data.
const ist = (d: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day} ${p.month}, ${p.hour}:${p.minute} ${String(p.dayPeriod).toUpperCase()}`;
};

type Suggestion = { registration_id: number; display_name: string; college: string | null; stat: string } | null;

export async function getHallOfFame(episodeId: number, actor: SessionAdmin) {
  requireSuperAdmin(actor);
  if (!(await db.osfEpisodes.findUnique({ where: { id: episodeId }, select: { id: true } }))) throw new HttpError(404, "Episode not found.");
  const awards = await db.osfHallOfFame.findMany({ where: { episode_id: episodeId }, omit: { photo_url: false } }); // the edit screen of one event
  const regs = await db.osfEpisodeRegistrations.findMany({ where: { episode_id: episodeId, students: { isNot: null } }, include: { students: true } });
  const attendees = regs.map((r) => ({ registration_id: r.id, full_name: r.students!.full_name ?? "", email: r.students!.email ?? "", college: r.students!.college })).sort((a, b) => a.full_name.toLowerCase().localeCompare(b.full_name.toLowerCase()) || a.registration_id - b.registration_id);
  const firstReg = regs.filter((r) => r.added_by_admin_id === null && r.registered_at).sort((a, b) => a.registered_at!.getTime() - b.registered_at!.getTime() || a.id - b.id)[0];
  const report = await attendanceReport(episodeId, { page_size: 50 }, actor);
  const rows = [...report.data];
  for (let page = 2; rows.length < report.total; page++) rows.push(...(await attendanceReport(episodeId, { page_size: 50, page }, actor)).data);
  const longest = rows.filter((r) => r.duration_seconds > 0).sort((a, b) => b.duration_seconds - a.duration_seconds)[0];
  const suggestions: Record<AwardKey, Suggestion> = {
    first_to_register: firstReg ? { registration_id: firstReg.id, display_name: firstReg.students!.full_name ?? "", college: firstReg.students!.college, stat: `Registered ${ist(firstReg.registered_at!)} IST` } : null,
    stayed_longest: longest ? { registration_id: longest.registration_id, display_name: longest.full_name, college: longest.college, stat: `${Math.round(longest.duration_seconds / 60)} min on the call` } : null,
    most_interactive: null, // Zoom does not report chat or questions, so the admin chooses
  };
  return {
    award_names: AWARDS, suggestions, attendees,
    awards: awards.map((a) => ({ id: a.id, award: a.award as AwardKey, registration_id: a.registration_id, display_name: a.display_name, college: a.college, stat: a.stat, photo_url: a.photo_url, consent_confirmed: a.consent_confirmed, is_published: a.is_published })),
  };
}

export async function saveAward(episodeId: number, key: string, raw: unknown, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  const k = award(key);
  const v = saveSchema.parse(raw);
  if (v.is_published && !v.consent_confirmed) throw new HttpError(400, "Confirm the student agreed to be featured before showing them on the website.");
  if (!(await db.osfEpisodes.findUnique({ where: { id: episodeId }, select: { id: true } }))) throw new HttpError(404, "Episode not found.");
  if (v.registration_id && !(await db.osfEpisodeRegistrations.findFirst({ where: { id: v.registration_id, episode_id: episodeId }, select: { id: true } }))) throw new HttpError(400, "Choose a student registered for this episode.");
  const data = { registration_id: v.registration_id ?? null, display_name: v.display_name, college: v.college ?? null, stat: v.stat ?? null, consent_confirmed: v.consent_confirmed, is_published: v.is_published, updated_at: new Date(), ...(v.photo_url !== undefined ? { photo_url: v.photo_url } : {}) };
  await db.osfHallOfFame.upsert({ where: { episode_id_award: { episode_id: episodeId, award: k } }, create: { episode_id: episodeId, award: k, ...data }, update: data });
  await audit(db, { actorId: actor.id, action: "hall_of_fame.save", entity: "event", entityId: String(episodeId), after: { award: k, published: v.is_published }, ...meta });
}

export async function deleteAward(episodeId: number, key: string, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  const k = award(key);
  await db.osfHallOfFame.deleteMany({ where: { episode_id: episodeId, award: k } });
  await audit(db, { actorId: actor.id, action: "hall_of_fame.delete", entity: "event", entityId: String(episodeId), after: { award: k }, ...meta });
}
