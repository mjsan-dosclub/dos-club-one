import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv-export";
import { eventEnd, eventPolicy, eventStart, programWeek, type EventPolicy } from "@/lib/events/time";
import { eventListSchema, eventSchema, rosterSchema, type EventInput } from "@/lib/validation/event";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";
import { normaliseEmail } from "./identity/resolve";
import { getZoom, ZoomError } from "./zoom";
import { enqueueZoomRegistrations, processZoomJobs } from "./zoom-jobs";

// Events admin (M3a). Ported from the OSF server (server.js episode routes, admin-events.js, episode-trash.js, DC-033).
// Tables live in schema `osf`. Super Admin only. Zoom checks and push notifications arrive with M3b and M4.
type Meta = { ip?: string; userAgent?: string | null };
type Tx = Prisma.TransactionClient;

function requireSuperAdmin(a: SessionAdmin) {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage events");
}

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
type Ep = NonNullable<Awaited<ReturnType<typeof db.osfEpisodes.findFirst>>> & { presenter_photo_url?: string | null; cover_photo_url?: string | null; past_cover_photo_url?: string | null };
/** Opt back in to the stored pictures: for one event that is opened or edited (DC-363). */
const EPISODE_PICTURES = { presenter_photo_url: false, cover_photo_url: false, past_cover_photo_url: false } as const;

export type EventRow = {
  id: number;
  episode_number: number | null;
  title: string | null;
  certificate_title: string | null;
  description: string | null;
  meta_description: string | null;
  event_date: string;
  event_time: string | null;
  presenter_name: string | null;
  presenter_designation: string | null;
  presenter_photo_url: string | null;
  cover_photo_url: string | null;
  past_cover_photo_url: string | null;
  event_mode: string | null;
  zoom_meeting_id: string | null;
  is_active: boolean | null;
  is_registration_open: boolean | null;
  is_test: boolean;
  is_silent: boolean;
  archived_at: string | null;
  registration_count: number;
  policy: EventPolicy;
};

function toRow(e: Ep, count: number, now = Date.now()): EventRow {
  const event_date = dayOf(e.event_date);
  return {
    id: e.id, episode_number: e.episode_number, title: e.title, certificate_title: e.certificate_title, description: e.description, meta_description: e.meta_description,
    event_date, event_time: e.event_time, presenter_name: e.presenter_name, presenter_designation: e.presenter_designation,
    presenter_photo_url: e.presenter_photo_url ?? null, cover_photo_url: e.cover_photo_url ?? null, past_cover_photo_url: e.past_cover_photo_url ?? null,
    event_mode: e.event_mode, zoom_meeting_id: e.zoom_meeting_id, is_active: e.is_active, is_registration_open: e.is_registration_open,
    is_test: e.is_test, is_silent: e.is_silent, archived_at: e.archived_at ? e.archived_at.toISOString() : null, registration_count: count,
    policy: eventPolicy({ event_date, event_time: e.event_time, is_test: e.is_test, archived_at: e.archived_at }, now),
  };
}

const times = (e: Ep) => ({ event_date: dayOf(e.event_date), event_time: e.event_time });

function conflict(message: string): never {
  throw new HttpError(409, message);
}

async function registrationCounts(ids: number[]) {
  const rows = await db.osfEpisodeRegistrations.groupBy({ by: ["episode_id"], where: { episode_id: { in: ids } }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.episode_id, r._count._all]));
}

function parseInput(raw: unknown): EventInput {
  const r = eventSchema.safeParse(raw);
  if (!r.success) throw r.error;
  return r.data;
}

function data(v: EventInput) {
  return {
    episode_number: v.episode_number, title: v.title, certificate_title: v.certificate_title, description: v.description ?? null, meta_description: v.meta_description ?? null,
    event_date: new Date(`${v.event_date}T00:00:00Z`), event_time: v.event_time, presenter_name: v.presenter_name,
    presenter_designation: v.presenter_designation ?? null,
    // Pictures: not sent means keep what is there; an empty value clears it; a new link replaces it (DC-038).
    ...(v.presenter_photo_url !== undefined ? { presenter_photo_url: v.presenter_photo_url } : {}),
    ...(v.cover_photo_url !== undefined ? { cover_photo_url: v.cover_photo_url } : {}),
    ...(v.past_cover_photo_url !== undefined ? { past_cover_photo_url: v.past_cover_photo_url } : {}),
    event_mode: v.event_mode, zoom_meeting_id: v.zoom_meeting_id, is_registration_open: v.is_registration_open,
    is_silent: v.is_silent,
    domain: v.domain ?? null, short_blurb: v.short_blurb ?? null, agenda: v.agenda as Prisma.InputJsonValue,
    recap: v.recap ?? null, lounge_notes: v.lounge_notes ?? null, recording_url: v.recording_url ?? null, materials: v.materials as Prisma.InputJsonValue,
  };
}

/** When Zoom is connected, the linked meeting must be a scheduled, auto-approve meeting at the same time as the episode (OSF rules). Not connected: the ID is kept unchecked. */
async function checkZoomMeeting(id: string | null | undefined, when: { event_date: string; event_time: string | null }) {
  const zoom = getZoom();
  if (!id || !zoom.configured()) return;
  try {
    await zoom.validateMeeting(id, when);
  } catch (e) {
    if (e instanceof ZoomError) throw new HttpError(e.status, e.message, { fields: { zoom_meeting_id: e.message } });
    throw e;
  }
}

async function checkDomain(tx: Tx, key: string | null | undefined) {
  if (!key) return;
  if (!(await tx.osfDomains.findUnique({ where: { key }, select: { key: true } }))) throw new HttpError(400, "Choose a valid domain.", { fields: { domain: "Choose a valid domain." } });
}

/** Replaces the speaker list and keeps the presenter fields in step with it (OSF syncPresenterColumns). Empty list: presenter fields stay as typed. */
async function setSpeakers(tx: Tx, episodeId: number, ids: number[]) {
  if (ids.length && (await tx.osfSpeakers.count({ where: { id: { in: ids } } })) !== ids.length) throw new HttpError(400, "One or more speakers do not exist.", { fields: { speaker_ids: "One or more speakers do not exist." } });
  await tx.osfEpisodeSpeakers.deleteMany({ where: { episode_id: episodeId } });
  if (!ids.length) return;
  await tx.osfEpisodeSpeakers.createMany({ data: ids.map((speaker_id, sort) => ({ episode_id: episodeId, speaker_id, sort })) });
  const chosen = await tx.osfSpeakers.findMany({ where: { id: { in: ids } }, omit: { photo_url: false } });
  await tx.osfEpisodes.update({ where: { id: episodeId }, data: presenterFields(ids.map((i) => chosen.find((c) => c.id === i)!)) });
}

type SpeakerLike = { honorific: string | null; name: string; designation: string | null; company: string | null; photo_url: string | null };
/** The presenter columns for an ordered speaker list: names joined with " & ", the lead's role and photo (OSF syncPresenterColumns). Also used when a speaker is edited. */
export function presenterFields(ordered: SpeakerLike[]) {
  const lead = ordered[0]!;
  return {
    presenter_name: ordered.map((x) => [x.honorific, x.name].filter(Boolean).join(" ")).join(" & "),
    presenter_designation: [lead.designation, lead.company].filter(Boolean).join(", ") || null,
    ...(lead.photo_url ? { presenter_photo_url: lead.photo_url } : {}),
  };
}

async function numberTaken(tx: Tx, n: number, exceptId?: number) {
  const hit = await tx.osfEpisodes.findFirst({ where: { episode_number: n, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
  if (hit) throw new HttpError(409, "An episode with this number already exists.", { fields: { episode_number: "An episode with this number already exists." } });
}

export async function createEvent(raw: unknown, actor: SessionAdmin, meta: Meta = {}): Promise<{ id: number; episode_number: number }> {
  requireSuperAdmin(actor);
  const v = parseInput(raw);
  await checkZoomMeeting(v.zoom_meeting_id, v);
  return db.$transaction(async (tx) => {
    await numberTaken(tx, v.episode_number);
    await checkDomain(tx, v.domain);
    const e = await tx.osfEpisodes.create({ data: { ...data(v), is_test: v.is_test } });
    if (v.speaker_ids) await setSpeakers(tx, e.id, v.speaker_ids);
    await audit(tx, { actorId: actor.id, action: "event.create", entity: "event", entityId: String(e.id), after: { episode_number: e.episode_number, title: e.title }, ...meta });
    return { id: e.id, episode_number: v.episode_number };
  });
}

export async function getEvent(id: number, actor: SessionAdmin): Promise<EventRow | null> {
  requireSuperAdmin(actor);
  const e = await db.osfEpisodes.findUnique({ where: { id }, omit: EPISODE_PICTURES });
  if (!e) return null;
  return toRow(e, (await registrationCounts([id])).get(id) ?? 0);
}

export type EventDetails = EventRow & {
  speaker_ids: number[]; domain: string | null; short_blurb: string | null; agenda: string[];
  recap: string | null; lounge_notes: string | null; recording_url: string | null; materials: { title: string; url: string }[];
};

/** Everything the edit form needs, including speakers, website details and lounge content. */
export async function getEventDetails(id: number, actor: SessionAdmin): Promise<EventDetails | null> {
  requireSuperAdmin(actor);
  const e = await db.osfEpisodes.findUnique({ where: { id }, omit: EPISODE_PICTURES, include: { episode_speakers: { orderBy: [{ sort: "asc" }, { speaker_id: "asc" }] } } });
  if (!e) return null;
  const row = toRow(e, (await registrationCounts([id])).get(id) ?? 0);
  return {
    ...row, speaker_ids: e.episode_speakers.map((x) => x.speaker_id), domain: e.domain, short_blurb: e.short_blurb,
    agenda: Array.isArray(e.agenda) ? (e.agenda as string[]) : [], recap: e.recap, lounge_notes: e.lounge_notes, recording_url: e.recording_url,
    materials: Array.isArray(e.materials) ? (e.materials as { title: string; url: string }[]) : [],
  };
}

/** Speakers and domains the form can pick from. */
export async function listSpeakerChoices(actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const rows = await db.osfSpeakers.findMany({ orderBy: [{ name: "asc" }, { id: "asc" }], select: { id: true, name: true, honorific: true, designation: true, company: true } });
  return rows;
}
export async function listDomainChoices(actor: SessionAdmin) {
  requireSuperAdmin(actor);
  return db.osfDomains.findMany({ where: { is_active: true }, orderBy: [{ sort: "asc" }, { label: "asc" }], select: { key: true, label: true } });
}

/** Edit rules are OSF's (server.js PUT /api/episodes/:id). */
export async function updateEvent(id: number, raw: unknown, actor: SessionAdmin, meta: Meta = {}, now = Date.now()): Promise<{ episode_number: number; past: boolean }> {
  requireSuperAdmin(actor);
  const v = parseInput(raw);
  return db.$transaction(async (tx) => {
    const [old] = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM osf.episodes WHERE id = ${id} FOR UPDATE`;
    if (!old) throw new HttpError(404, "Episode not found");
    const cur = await tx.osfEpisodes.findUniqueOrThrow({ where: { id } });
    if (cur.archived_at) conflict("Archived events cannot be edited. Their registration records are retained.");
    // DC-250: a Super Admin may change the test status of an event after it is created.
    const before = times(cur);
    const scheduleChanged = before.event_date !== v.event_date || String(before.event_time) !== String(v.event_time);
    const started = eventStart(before);
    if (scheduleChanged && !cur.is_test && (started === null || started <= now)) conflict("A real event that has started cannot be rescheduled as an upcoming event. Archive it and create a new event.");
    if (scheduleChanged && (await tx.osfAttendanceSyncs.findUnique({ where: { episode_id: id } }))) conflict("This episode already has attendance records. Create a new episode instead of changing its schedule.");
    if (cur.episode_number !== v.episode_number) {
      const published = (await tx.osfEpisodeRegistrations.count({ where: { episode_id: id } })) + (await tx.osfInviteCampaigns.count({ where: { episode_id: id } }));
      if (published) conflict("Keep the episode number after registrations or invitation campaigns exist. Create a new episode for a different event.");
      await numberTaken(tx, v.episode_number, id);
    }
    if (cur.zoom_meeting_id && (v.zoom_meeting_id !== cur.zoom_meeting_id || v.event_mode === "Offline") && (await tx.osfEpisodeRegistrations.count({ where: { episode_id: id } }))) {
      conflict("A Zoom meeting cannot be changed or removed after students register. Create a new episode for a different meeting.");
    }
    await checkDomain(tx, v.domain);
    if (v.zoom_meeting_id && (v.zoom_meeting_id !== cur.zoom_meeting_id || scheduleChanged)) await checkZoomMeeting(v.zoom_meeting_id, v);
    await tx.osfEpisodes.update({
      where: { id },
      data: { ...data(v), ...(scheduleChanged ? { reminder_sent: false, starting_now_sent: false } : {}) },
    });
    if (v.speaker_ids) await setSpeakers(tx, id, v.speaker_ids);
    await enqueueZoomRegistrations(tx, id);
    if (scheduleChanged) {
      await tx.osfInviteCampaigns.updateMany({ where: { episode_id: id, status: "running" }, data: { status: "paused", last_error: "Episode schedule changed. Review the message and schedule before resuming." } });
    }
    await audit(tx, { actorId: actor.id, action: "event.update", entity: "event", entityId: String(id), before: { episode_number: cur.episode_number, event_date: before.event_date, event_time: cur.event_time }, after: { episode_number: v.episode_number, event_date: v.event_date, event_time: v.event_time }, ...meta });
    return { episode_number: v.episode_number, past: eventPolicy({ event_date: v.event_date, event_time: v.event_time, is_test: cur.is_test, archived_at: cur.archived_at }, now).past };
  });
}

export async function setRegistrationOpen(id: number, open: boolean, actor: SessionAdmin, meta: Meta = {}): Promise<void> {
  requireSuperAdmin(actor);
  const r = await db.osfEpisodes.updateMany({ where: { id, archived_at: null }, data: { is_registration_open: open } });
  if (!r.count) throw new HttpError(404, "Episode not found");
  await audit(db, { actorId: actor.id, action: open ? "event.registration_open" : "event.registration_close", entity: "event", entityId: String(id), ...meta });
}

export type Page<T> = { data: T[]; total: number; page: number; page_size: number };
const paginate = <T>(rows: T[], page: number, size: number): T[] => rows.slice((page - 1) * size, page * size);
const like = (s: string | null | undefined, q: string) => (s ?? "").toLowerCase().includes(q.toLowerCase());

/** Dashboard (period upcoming) and Past events (period past). The table is small, so filtering and sorting happen here, in IST. */
export async function listEvents(rawQuery: unknown, actor: SessionAdmin, now = Date.now()): Promise<Page<EventRow>> {
  requireSuperAdmin(actor);
  const q = eventListSchema.parse(rawQuery);
  if (q.from && q.to && q.from > q.to) throw new HttpError(400, "Start date must be before end date.");
  const all = await db.osfEpisodes.findMany();
  const counts = await registrationCounts(all.map((e) => e.id));
  let rows = all.filter((e) => {
    const end = eventEnd(times(e));
    if (q.period === "upcoming" ? !(e.archived_at === null && end !== null && end > now) : !(end === null || end <= now)) return false;
    if (q.search && !(like(e.title, q.search) || like(e.presenter_name, q.search) || String(e.episode_number ?? "").includes(q.search))) return false;
    if (q.mode && e.event_mode !== q.mode) return false;
    if (q.type && e.is_test !== (q.type === "test")) return false;
    if (q.archive && (e.archived_at !== null) !== (q.archive === "archived")) return false;
    const d = dayOf(e.event_date);
    return !(q.from && d < q.from) && !(q.to && d > q.to);
  });
  const sort = q.sort ?? (q.period === "upcoming" ? "date_asc" : "date_desc");
  const start = (e: Ep) => eventStart(times(e)) ?? Number.MAX_SAFE_INTEGER;
  const cmp: Record<string, (a: Ep, b: Ep) => number> = {
    date_desc: (a, b) => dayOf(b.event_date).localeCompare(dayOf(a.event_date)) || b.id - a.id,
    date_asc: (a, b) => start(a) - start(b) || a.id - b.id,
    number_desc: (a, b) => (b.episode_number ?? 0) - (a.episode_number ?? 0),
    number_asc: (a, b) => (a.episode_number ?? 0) - (b.episode_number ?? 0),
    title: (a, b) => (a.title ?? "").toLowerCase().localeCompare((b.title ?? "").toLowerCase()) || a.id - b.id,
    title_desc: (a, b) => (b.title ?? "").toLowerCase().localeCompare((a.title ?? "").toLowerCase()) || b.id - a.id,
    registrations_desc: (a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || b.id - a.id,
    registrations_asc: (a, b) => (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0) || a.id - b.id,
  };
  rows = [...rows].sort(cmp[sort]!);
  return { data: paginate(rows, q.page, q.page_size).map((e) => toRow(e, counts.get(e.id) ?? 0, now)), total: rows.length, page: q.page, page_size: q.page_size };
}

/** Totals and the five newest registrations for the Dashboard header (OSF /dashboard-overview). */
export async function dashboardOverview(actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const [episodes, registrations, recent] = await Promise.all([
    db.osfEpisodes.count(),
    db.osfEpisodeRegistrations.count(),
    db.osfEpisodeRegistrations.findMany({ orderBy: [{ registered_at: "desc" }, { id: "desc" }], take: 5, include: { episodes: { select: { episode_number: true } }, students: { select: { id: true, full_name: true, college: true } } } }),
  ]);
  return { totals: { episodes, registrations }, recent: recent.map((r) => ({ registered_at: r.registered_at ? r.registered_at.toISOString() : null, episode_number: r.episodes?.episode_number ?? null, student_id: r.students?.id ?? null, full_name: r.students?.full_name ?? null, college: r.students?.college ?? null })) };
}

// ---- Roster (OSF AttendeesPage) ----
export type RosterRow = {
  registration_id: number; student_id: number; full_name: string | null; email: string | null; whatsapp_number: string | null; country_code: string | null;
  college: string | null; degree: string | null; department: string | null; year_of_study: string | null; gender: string | null; is_dos_club_member: string | null;
  excited_topic: string | null; registered_at: string | null; whatsapp_status: "withdrawn" | "opted_in" | "declined" | "not_recorded";
  whatsapp_opt_in: boolean | null; whatsapp_consent_at: string | null; whatsapp_withdrawn_at: string | null;
  whatsapp_consent_number: string | null; whatsapp_notice_version: string | null;
  zoom_status: "zoom_managed" | "pending" | "rate_limited" | "failed" | "not_sent"; zoom_error: string | null; zoom_next_attempt: string | null;
};

type Reg = Prisma.OsfEpisodeRegistrationsGetPayload<{ include: { students: true; zoom_registration_jobs: true } }>;

const zoomStatus = (r: Reg): RosterRow["zoom_status"] => (r.zoom_registration_jobs?.status === "registered" ? "zoom_managed" : ((r.zoom_registration_jobs?.invitation_status as RosterRow["zoom_status"] | undefined) ?? "not_sent"));

export function whatsappStatus(r: { whatsapp_opt_in: boolean | null; whatsapp_withdrawn_at: Date | null; whatsapp_notice_version: string | null; whatsapp_consent_number: string | null }): RosterRow["whatsapp_status"] {
  if (r.whatsapp_withdrawn_at) return "withdrawn";
  if (r.whatsapp_opt_in === true && r.whatsapp_notice_version !== null && r.whatsapp_consent_number !== null) return "opted_in";
  if (r.whatsapp_opt_in === false) return "declined";
  return "not_recorded";
}

/** DC-169, DC-170: agreeing to the membership is the consent (WhatsApp and other communications). Every member is opted in; no member record = not recorded. The roster reads that, not a per-event answer. */
type MemberConsent = { at: Date | null };
async function memberConsents(emails: (string | null)[]): Promise<Map<string, MemberConsent>> {
  const keys = [...new Set(emails.filter((e): e is string => !!e && e.includes("@")).map((e) => normaliseEmail(e)))];
  const members = keys.length ? await db.member.findMany({ where: { emailKey: { in: keys } }, select: { emailKey: true, consentedAt: true, registeredAt: true } }) : [];
  return new Map(members.map((m) => [m.emailKey, { at: m.consentedAt ?? m.registeredAt }]));
}
const consentStatus = (c: MemberConsent | undefined): RosterRow["whatsapp_status"] => (c ? "opted_in" : "not_recorded");
const consentOf = (m: Map<string, MemberConsent>, email: string | null) => (email && email.includes("@") ? m.get(normaliseEmail(email)) : undefined);

const yearKey = (y: string | null) => (y && /^[1-6]/.test(y) ? y[0]! : y);
const istDay = (d: Date) => new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export async function roster(episodeId: number, rawQuery: unknown, actor: SessionAdmin, now = Date.now()) {
  requireSuperAdmin(actor);
  const q = rosterSchema.parse(rawQuery);
  if (q.from && q.to && q.from > q.to) throw new HttpError(400, "Start date must be before end date.");
  const ep = await db.osfEpisodes.findUnique({ where: { id: episodeId } });
  if (!ep) throw new HttpError(404, "Episode not found.");
  const regs: Reg[] = await db.osfEpisodeRegistrations.findMany({ where: { episode_id: episodeId, students: { isNot: null } }, include: { students: true, zoom_registration_jobs: true } });
  const consents = await memberConsents(regs.map((r) => r.students!.email));
  const rows = regs.filter((r) => {
    const s = r.students!;
    if (q.search && !(like(s.full_name, q.search) || like(s.email, q.search) || like(s.whatsapp_number, q.search))) return false;
    if (q.college && !like(s.college, q.college)) return false;
    if (q.department && !like(s.department, q.department)) return false;
    if (q.member && s.is_dos_club_member !== q.member) return false;
    if (q.year && yearKey(s.year_of_study) !== q.year) return false;
    if (q.whatsapp && consentStatus(consentOf(consents, s.email)) !== q.whatsapp) return false;
    if (q.zoom && zoomStatus(r) !== q.zoom) return false;
    const d = r.registered_at ? istDay(r.registered_at) : "";
    return !(q.from && d < q.from) && !(q.to && d > q.to);
  });
  const name = (r: Reg) => (r.students!.full_name ?? "").toLowerCase();
  const college = (r: Reg) => (r.students!.college ?? "").toLowerCase();
  const t = (r: Reg) => r.registered_at?.getTime() ?? 0;
  const sorts: Record<string, (a: Reg, b: Reg) => number> = {
    newest: (a, b) => t(b) - t(a) || b.id - a.id,
    oldest: (a, b) => t(a) - t(b) || a.id - b.id,
    name: (a, b) => name(a).localeCompare(name(b)) || a.id - b.id,
    name_desc: (a, b) => name(b).localeCompare(name(a)) || b.id - a.id,
    college: (a, b) => college(a).localeCompare(college(b)) || name(a).localeCompare(name(b)) || a.id - b.id,
    college_desc: (a, b) => college(b).localeCompare(college(a)) || name(a).localeCompare(name(b)) || a.id - b.id,
  };
  rows.sort(sorts[q.sort ?? "newest"]!);
  const data: RosterRow[] = paginate(rows, q.page, q.page_size).map((r) => {
    const s = r.students!;
    const c = consentOf(consents, s.email);
    const optedIn = consentStatus(c) === "opted_in";
    return {
      registration_id: r.id, student_id: s.id, full_name: s.full_name, email: s.email, whatsapp_number: s.whatsapp_number, country_code: s.country_code,
      college: s.college, degree: s.degree, department: s.department, year_of_study: s.year_of_study, gender: s.gender, is_dos_club_member: s.is_dos_club_member,
      excited_topic: s.excited_topic, registered_at: r.registered_at ? r.registered_at.toISOString() : null, whatsapp_status: consentStatus(c),
      whatsapp_opt_in: c ? true : null, whatsapp_consent_at: c?.at?.toISOString() ?? null, whatsapp_withdrawn_at: null,
      whatsapp_consent_number: optedIn ? [s.country_code, s.whatsapp_number].filter(Boolean).join(" ") || null : null, whatsapp_notice_version: optedIn ? "Member sign-up" : null,
      // The personal join link is never sent to the list; only the status and a safe reason.
      zoom_status: zoomStatus(r), zoom_error: r.zoom_registration_jobs?.status === "registered" ? null : (r.zoom_registration_jobs?.last_error ?? null), zoom_next_attempt: r.zoom_registration_jobs && r.zoom_registration_jobs.status !== "registered" ? r.zoom_registration_jobs.next_attempt_at.toISOString() : null,
    };
  });
  const review_count = await db.osfAttendanceParticipants.count({ where: { episode_id: episodeId, registration_id: null, duplicate_of: null } });
  return { episode: { ...toRow(ep, regs.length, now) }, data, total: rows.length, page: q.page, page_size: q.page_size, review_count };
}

/** Withdraw only: an admin can record that a student stopped WhatsApp updates, never grant consent for them. */
export async function withdrawWhatsapp(episodeId: number, registrationId: number, confirmation: string, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  if (confirmation !== "WITHDRAW WHATSAPP") throw new HttpError(400, "Please confirm the WhatsApp withdrawal.");
  const reg = await db.osfEpisodeRegistrations.findFirst({ where: { id: registrationId, episode_id: episodeId } });
  if (!reg) throw new HttpError(404, "Registration not found.");
  await db.osfEpisodeRegistrations.update({
    where: { id: registrationId },
    data: { whatsapp_withdrawn_at: reg.whatsapp_withdrawn_at ?? new Date(), whatsapp_withdrawal_source: reg.whatsapp_withdrawal_source ?? "admin_recorded_request" },
  });
  await audit(db, { actorId: actor.id, action: "event.whatsapp_withdrawn", entity: "event_registration", entityId: String(registrationId), ...meta });
}

/** Registrations of past, started or archived real events are kept (OSF). */
export async function removeRegistration(episodeId: number, studentId: number, actor: SessionAdmin, meta: Meta = {}, now = Date.now()) {
  requireSuperAdmin(actor);
  await db.$transaction(async (tx) => {
    const ep = await tx.osfEpisodes.findUnique({ where: { id: episodeId } });
    if (!ep) throw new HttpError(404, "Episode not found.");
    if (!eventPolicy({ ...times(ep), is_test: ep.is_test, archived_at: ep.archived_at }, now).can_delete) conflict("Registration records for past, started or archived real events are retained.");
    const r = await tx.osfEpisodeRegistrations.deleteMany({ where: { episode_id: episodeId, student_id: studentId } });
    if (!r.count) throw new HttpError(404, "Registration not found.");
    await audit(tx, { actorId: actor.id, action: "event.registration_removed", entity: "event", entityId: String(episodeId), after: { studentId }, ...meta });
  });
}

// ---- Archive ----
export async function archiveEvent(id: number, confirmation: string, actor: SessionAdmin, meta: Meta = {}, now = Date.now()): Promise<{ episode_number: number | null }> {
  requireSuperAdmin(actor);
  return db.$transaction(async (tx) => {
    const ep = await tx.osfEpisodes.findUnique({ where: { id } });
    if (!ep) throw new HttpError(404, "Episode not found.");
    if (!eventPolicy({ ...times(ep), is_test: ep.is_test, archived_at: ep.archived_at }, now).can_archive) conflict("Only completed, unarchived events can be archived.");
    if (confirmation !== `ARCHIVE EPISODE ${ep.episode_number}`) throw new HttpError(400, "Archive confirmation does not match.");
    await tx.osfEpisodes.update({ where: { id }, data: { archived_at: new Date(now), is_active: false, is_registration_open: false } });
    await tx.osfInviteCampaigns.updateMany({ where: { episode_id: id, status: "running" }, data: { status: "paused", last_error: "Event archived. Registration history is retained." } });
    await audit(tx, { actorId: actor.id, action: "event.archive", entity: "event", entityId: String(id), ...meta });
    return { episode_number: ep.episode_number };
  });
}

export async function unarchiveEvent(id: number, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  const r = await db.osfEpisodes.updateMany({ where: { id, archived_at: { not: null } }, data: { archived_at: null } });
  if (!r.count) throw new HttpError(404, "Archived event not found.");
  await audit(db, { actorId: actor.id, action: "event.unarchive", entity: "event", entityId: String(id), ...meta });
}

// ---- Trash (OSF episode-trash.js): a snapshot of the event and everything hanging off it, restorable ----
// Table names and conditions are fixed here, never taken from input.
const TRASH_TABLES: [string, string][] = [
  ["episodes", "id = $1"],
  ["episode_registrations", "episode_id = $1"],
  ["zoom_registration_jobs", "registration_id IN (SELECT id FROM osf.episode_registrations WHERE episode_id = $1)"],
  ["invite_campaigns", "episode_id = $1"],
  ["invite_batches", "campaign_id IN (SELECT id FROM osf.invite_campaigns WHERE episode_id = $1)"],
  ["invite_recipients", "campaign_id IN (SELECT id FROM osf.invite_campaigns WHERE episode_id = $1)"],
  ["invite_delivery_imports", "campaign_id IN (SELECT id FROM osf.invite_campaigns WHERE episode_id = $1)"],
  ["attendance_syncs", "episode_id = $1"],
  ["attendance_participants", "episode_id = $1"],
  ["attendance_overrides", "registration_id IN (SELECT id FROM osf.episode_registrations WHERE episode_id = $1)"],
  ["attendance_audit", "episode_id = $1"],
  ["attendance_tasks", "episode_id = $1"],
  ["episode_speakers", "episode_id = $1"],
  ["tips", "episode_id = $1"],
  ["hall_of_fame", "episode_id = $1"],
];
type Snapshot = Record<string, Record<string, unknown>[]>;

const fingerprint = (s: Snapshot) => createHash("sha256").update(JSON.stringify(s)).digest("hex");

async function snapshotEvent(tx: Tx, id: number, now: number, lock = false): Promise<Snapshot> {
  const snap: Snapshot = {};
  for (const [table, cond] of TRASH_TABLES) {
    const rows = await tx.$queryRawUnsafe<{ record: Record<string, unknown> }[]>(`SELECT to_jsonb(t) AS record FROM osf.${table} t WHERE ${cond} ORDER BY to_jsonb(t)::text${lock ? " FOR UPDATE" : ""}`, id);
    snap[table] = rows.map((r) => r.record);
  }
  const ep = snap.episodes![0];
  if (!ep) throw new HttpError(404, "Episode not found.");
  const policy = eventPolicy({ event_date: String(ep.event_date).slice(0, 10), event_time: (ep.event_time as string | null) ?? null, is_test: ep.is_test === true, archived_at: (ep.archived_at as string | null) ?? null }, now);
  if (!policy.can_delete) conflict("Past or started real events cannot be deleted. Archive completed events to keep their registration records.");
  return snap;
}

export type TrashPreview = { episode: { id: number; episode_number: number; title: string; is_test: boolean }; counts: Record<string, number>; fingerprint: string };

function previewOf(s: Snapshot): TrashPreview {
  const ep = s.episodes![0]!;
  return { episode: { id: Number(ep.id), episode_number: Number(ep.episode_number), title: String(ep.title), is_test: ep.is_test === true }, counts: Object.fromEntries(TRASH_TABLES.map(([t]) => [t, s[t]!.length])), fingerprint: fingerprint(s) };
}

export async function trashPreview(id: number, actor: SessionAdmin, now = Date.now()): Promise<TrashPreview> {
  requireSuperAdmin(actor);
  return db.$transaction((tx) => snapshotEvent(tx, id, now)).then(previewOf);
}

export async function trashEvent(id: number, input: { confirmation?: string; fingerprint?: string }, actor: SessionAdmin, meta: Meta = {}, now = Date.now()) {
  requireSuperAdmin(actor);
  return db.$transaction(async (tx) => {
    for (const key of [7410626, 7410627, 7410628]) await tx.$executeRaw`SELECT pg_advisory_xact_lock(${key})`;
    const snap = await snapshotEvent(tx, id, now, true);
    const ep = snap.episodes![0]!;
    if (input.confirmation !== `TRASH EPISODE ${ep.episode_number}` || input.fingerprint !== fingerprint(snap)) {
      conflict("Event records changed or confirmation does not match. Refresh the preview before removing it.");
    }
    const trashId = randomUUID();
    await tx.osfEpisodeTrash.create({ data: { id: trashId, episode_id: id, episode_number: Number(ep.episode_number), title: String(ep.title), snapshot: snap as Prisma.InputJsonValue } });
    for (const [table, cond] of [...TRASH_TABLES].reverse()) await tx.$executeRawUnsafe(`DELETE FROM osf.${table} WHERE ${cond}`, id);
    await audit(tx, { actorId: actor.id, action: "event.trash", entity: "event", entityId: String(id), after: { episode_number: ep.episode_number, trashId }, ...meta });
    return { trash_id: trashId, ...previewOf(snap) };
  });
}

export async function listTrash(actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const rows = await db.osfEpisodeTrash.findMany({ where: { restored_at: null }, orderBy: { deleted_at: "desc" }, select: { id: true, episode_number: true, title: true, deleted_at: true } });
  return rows.map((r) => ({ id: r.id, episode_number: r.episode_number, title: r.title, deleted_at: r.deleted_at.toISOString() }));
}

export async function listArchived(actor: SessionAdmin, rawQuery: unknown = {}, now = Date.now()) {
  return listEvents({ ...(rawQuery as object), period: "past", archive: "archived" }, actor, now);
}

/** Restoring brings the event back closed and silent, never restarts an invitation campaign, and keeps WhatsApp withdrawals. */
export async function restoreEvent(trashId: string, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  return db.$transaction(async (tx) => {
    const row = await tx.osfEpisodeTrash.findUnique({ where: { id: trashId } });
    if (!row || row.restored_at) throw new HttpError(404, "This event is not in Trash.");
    const clash = await tx.osfEpisodes.findFirst({ where: { OR: [{ id: row.episode_id }, { episode_number: row.episode_number }] }, select: { id: true } });
    if (clash) conflict("An existing episode uses this ID or episode number. Resolve that conflict before restoring the event.");
    const snap = row.snapshot as unknown as Snapshot;
    const ep = snap.episodes![0]!;
    snap.episodes = [{ ...ep, is_active: ep.is_active !== false, is_registration_open: false, is_silent: true }];
    const now = new Date().toISOString();
    snap.episode_registrations = snap.episode_registrations!.map((r) => (r.whatsapp_opt_in === true ? { ...r, whatsapp_withdrawn_at: r.whatsapp_withdrawn_at ?? now, whatsapp_withdrawal_source: r.whatsapp_withdrawal_source ?? "trash_restore_suppression" } : r));
    snap.invite_campaigns = snap.invite_campaigns!.map((c) => (c.status === "running" ? { ...c, status: "paused" } : c));
    snap.attendance_tasks = snap.attendance_tasks!.map((t) => ({ ...t, status: "paused" }));
    for (const [table] of TRASH_TABLES) {
      if (snap[table]!.length) await tx.$executeRawUnsafe(`INSERT INTO osf.${table} SELECT * FROM jsonb_populate_recordset(NULL::osf.${table}, $1::jsonb)`, JSON.stringify(snap[table]));
    }
    await tx.osfEpisodeTrash.update({ where: { id: trashId }, data: { restored_at: new Date() } });
    await audit(tx, { actorId: actor.id, action: "event.restore", entity: "event", entityId: String(row.episode_id), after: { episode_number: row.episode_number }, ...meta });
    return { episode_number: row.episode_number };
  });
}

export async function purgeTrash(trashId: string, confirmation: string, actor: SessionAdmin, meta: Meta = {}) {
  requireSuperAdmin(actor);
  if (confirmation !== "DELETE PERMANENTLY") throw new HttpError(400, "Please type DELETE PERMANENTLY to confirm.");
  const r = await db.osfEpisodeTrash.deleteMany({ where: { id: trashId, restored_at: null } });
  if (!r.count) throw new HttpError(404, "This event is not in Trash.");
  await audit(db, { actorId: actor.id, action: "event.purge", entity: "event_trash", entityId: trashId, ...meta });
}

// ---- Roster downloads (OSF rosterCsv and whatsappCsv) ----
const istText = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "");

/** The filtered roster as CSV (all pages). kind "whatsapp" is the minimal list of people who agreed to WhatsApp updates for this event only. */
export async function rosterCsv(episodeId: number, rawQuery: unknown, kind: "roster" | "whatsapp", actor: SessionAdmin): Promise<string> {
  requireSuperAdmin(actor);
  const base = { ...(rawQuery as object), page_size: 50 };
  const first = await roster(episodeId, { ...base, page: 1 }, actor);
  const rows = [...first.data];
  for (let page = 2; rows.length < first.total && page <= Math.ceil(first.total / 50); page++) rows.push(...(await roster(episodeId, { ...base, page }, actor)).data);
  if (kind === "whatsapp") {
    return toCsv(["Episode", "Name", "WhatsApp number consented to", "Scope", "Consent recorded at", "Notice version"],
      rows.filter((r) => r.whatsapp_status === "opted_in" && !r.whatsapp_withdrawn_at && r.whatsapp_consent_number)
        .map((r) => [first.episode.episode_number, r.full_name, r.whatsapp_consent_number, "Member sign-up consent", r.whatsapp_consent_at, r.whatsapp_notice_version]));
  }
  return toCsv(["Full Name", "Email", "WhatsApp", "Gender", "College", "Degree", "Department", "Year of Study", "Topic", "Registered At (IST)", "WhatsApp Consent"],
    rows.map((r) => [r.full_name, r.email, r.whatsapp_number, r.gender, r.college, r.degree, r.department, r.year_of_study, r.excited_topic, istText(r.registered_at), r.whatsapp_status]));
}

/** Register one waiting student with Zoom now (OSF "send invitation"). Zoom sends the confirmation email; nothing is sent from here. */
export async function retryZoomRegistration(episodeId: number, registrationId: number, actor: SessionAdmin, meta: Meta = {}, now = Date.now()): Promise<string> {
  requireSuperAdmin(actor);
  const reg = await db.osfEpisodeRegistrations.findFirst({ where: { id: registrationId, episode_id: episodeId }, include: { zoom_registration_jobs: true, episodes: true } });
  if (!reg) throw new HttpError(404, "Registration not found.");
  if (reg.zoom_registration_jobs?.status === "registered") return "Already registered with Zoom. Zoom handles the confirmation email; to resend it, open the meeting in Zoom.";
  const ep = reg.episodes!;
  if (!(ep.zoom_meeting_id && ep.event_mode === "Online")) throw new HttpError(400, "Link a Zoom meeting to this online event first.");
  const zoom = getZoom();
  if (!zoom.configured()) throw new HttpError(503, "Zoom is not connected yet. The owner must add the Zoom settings.");
  await db.$transaction(async (tx) => {
    await enqueueZoomRegistrations(tx, episodeId);
    await tx.osfZoomRegistrationJobs.update({ where: { registration_id: registrationId }, data: { next_attempt_at: new Date(now), invitation_status: "pending", last_error: null } });
  });
  await processZoomJobs({ limit: 1, registrationId, zoom, now: () => now });
  await audit(db, { actorId: actor.id, action: "event.zoom_retry", entity: "event_registration", entityId: String(registrationId), ...meta });
  const job = await db.osfZoomRegistrationJobs.findUnique({ where: { registration_id: registrationId } });
  return job?.status === "registered" ? "Registered with Zoom. Zoom sends the confirmation email." : (job?.last_error ?? "Zoom registration queued; it will be retried.");
}

/** The filtered events list as CSV (all pages), for the Events, Past events and Archived downloads. */
export async function eventsCsv(rawQuery: unknown, actor: SessionAdmin, now = Date.now()): Promise<string> {
  requireSuperAdmin(actor);
  const base = { ...(rawQuery as object), page_size: 50 };
  const first = await listEvents({ ...base, page: 1 }, actor, now);
  const rows = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / 50); page++) rows.push(...(await listEvents({ ...base, page }, actor, now)).data);
  const status = (e: EventRow) => (e.archived_at ? "Archived" : e.policy.past ? "Completed" : e.is_registration_open === false ? "Registration closed" : "Registration open");
  return toCsv(["Episode", "Title", "Presenter", "Mode", "Date", "Time (IST)", "Registrations", "Status", "Test event", "Zoom meeting ID"],
    rows.map((e) => [e.episode_number, e.title, e.presenter_name, e.event_mode, e.event_date, e.event_time, e.registration_count, status(e), e.is_test ? "Yes" : "No", e.zoom_meeting_id]));
}

/** Everything the Dashboard shows: totals, the programme week, upcoming and live workshops (nearest first) and the newest registrations. */
export async function dashboardData(actor: SessionAdmin, now = Date.now()) {
  requireSuperAdmin(actor);
  const [list, overview] = await Promise.all([listEvents({ period: "upcoming", sort: "date_asc", page_size: 50 }, actor, now), dashboardOverview(actor)]);
  const upcoming = list.data.map((e) => {
    const t = { event_date: e.event_date, event_time: e.event_time };
    const s = eventStart(t), f = eventEnd(t);
    return { ...e, live: s !== null && f !== null && s <= now && now < f };
  });
  // Board 23 banner: Zoom registrations that failed, per upcoming or live workshop.
  const failedRows = upcoming.length
    ? await db.osfEpisodeRegistrations.groupBy({ by: ["episode_id"], where: { episode_id: { in: upcoming.map((e) => e.id) }, zoom_registration_jobs: { is: { invitation_status: "failed" } } }, _count: { _all: true } })
    : [];
  const failed = failedRows.map((r) => ({ id: r.episode_id!, episode_number: upcoming.find((e) => e.id === r.episode_id)?.episode_number ?? null, count: r._count._all })).filter((f) => f.count > 0);
  return { upcoming, totals: overview.totals, recent: overview.recent, failed, week: programWeek(now) };
}
