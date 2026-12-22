import "server-only";
import { withBanners } from "./stored-pictures";
import Papa from "papaparse";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { MAX_CSV_ROWS, checkCsvUpload } from "@/lib/csv";
import { downloadBanner } from "./banner-fetch";
import { byText, like, paginate, type Page } from "@/lib/list";
import { hackathonListSchema, hackathonSchema, type HackathonInput } from "@/lib/validation/hackathon";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Hackathons (canvas 60 to 62, DC-095): manual and bulk-uploaded events wait in the review queue; a Super Admin approves, corrects or hides them.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage hackathons");
};
const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const date = (s: string) => new Date(`${s}T00:00:00Z`);

export type HackathonRow = {
  id: string; title: string; organizer: string; officialUrl: string; bannerUrl: string | null; description: string | null;
  format: string; regStatus: string; city: string | null; country: string | null; startsOn: string; endsOn: string; regDeadline: string | null;
  prizeKind: string; currency: string | null; prizeValue: number | null; goodies: boolean; source: string; state: string;
  rewards: { kind: string; label: string; details: string | null }[]; createdAt: string;
};

type Full = Prisma.HackathonEventGetPayload<{ include: { rewards: true } }>;
const toRow = (e: Full): HackathonRow => ({
  id: e.id, title: e.title, organizer: e.organizer, officialUrl: e.officialUrl, bannerUrl: e.bannerUrl, description: e.description,
  format: e.format, regStatus: e.regStatus, city: e.city, country: e.country, startsOn: ymd(e.startsOn)!, endsOn: ymd(e.endsOn)!, regDeadline: ymd(e.regDeadline),
  prizeKind: e.prizeKind, currency: e.currency, prizeValue: e.prizeValue === null ? null : Number(e.prizeValue), goodies: e.goodies, source: e.source, state: e.state,
  rewards: e.rewards.map((r) => ({ kind: r.kind, label: r.label, details: r.details })), createdAt: e.createdAt.toISOString(),
});
const dataOf = (v: HackathonInput) => ({
  title: v.title, organizer: v.organizer, officialUrl: v.officialUrl, bannerUrl: v.bannerUrl ?? null, description: v.description ?? null, format: v.format, regStatus: v.regStatus,
  city: v.city ?? null, country: v.country ?? null, startsOn: date(v.startsOn), endsOn: date(v.endsOn), regDeadline: v.regDeadline ? date(v.regDeadline) : null,
  prizeKind: v.prizeKind, currency: v.prizeKind === "AMOUNT" ? v.currency ?? null : null, prizeValue: v.prizeKind === "AMOUNT" ? v.prizeValue ?? null : null, goodies: v.goodies,
});
const stateOfTab = { approved: "APPROVED", review: "NEEDS_REVIEW", hidden: "HIDDEN" } as const;

export async function hackathonCounts(actor: SessionAdmin) {
  requireSuper(actor);
  const g = await db.hackathonEvent.groupBy({ by: ["state"], _count: { _all: true } });
  const n = (s: string) => g.find((x) => x.state === s)?._count._all ?? 0;
  return { approved: n("APPROVED"), review: n("NEEDS_REVIEW"), hidden: n("HIDDEN") };
}

export async function listHackathons(actor: SessionAdmin, rawQuery: unknown): Promise<Page<HackathonRow>> {
  requireSuper(actor);
  const q = parseOrThrow(hackathonListSchema, rawQuery);
  const all = (await withBanners(await db.hackathonEvent.findMany({ where: { state: stateOfTab[q.tab], ...(q.status ? { regStatus: q.status } : {}), ...(q.source ? { source: q.source } : {}), ...(q.format ? { format: q.format } : {}) }, include: { rewards: true } }))).map(toRow);
  const rows = all.filter((e) => !q.search || like(e.title, q.search) || like(e.organizer, q.search));
  rows.sort((a, b) => (q.sort === "title" ? byText(a.title, b.title) : q.sort === "title_desc" ? byText(b.title, a.title) : q.sort === "oldest" ? a.startsOn.localeCompare(b.startsOn) : b.startsOn.localeCompare(a.startsOn)));
  return { data: paginate(rows, q.page, q.page_size), total: rows.length, page: q.page, page_size: q.page_size };
}

export async function getHackathon(actor: SessionAdmin, id: string): Promise<HackathonRow> {
  requireSuper(actor);
  const e = await db.hackathonEvent.findUnique({ where: { id }, omit: { bannerUrl: false }, include: { rewards: true } });
  if (!e) throw new HttpError(404, "That event does not exist.");
  return toRow(e);
}

/** The oldest-first queue for the review tab: just enough to list. */
export async function reviewQueue(actor: SessionAdmin, search?: string) {
  requireSuper(actor);
  const rows = await db.hackathonEvent.findMany({ where: { state: "NEEDS_REVIEW" }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, source: true } });
  return rows.filter((r) => !search || like(r.title, search));
}

async function duplicate(url: string, exceptId?: string) {
  const d = await db.hackathonEvent.findUnique({ where: { officialUrl: url }, select: { id: true } });
  return d && d.id !== exceptId;
}

/** Adds an event to the review queue (canvas 62: nothing is published until approved). */
export async function createHackathon(actor: SessionAdmin, input: unknown, meta: Meta = {}) {
  requireSuper(actor);
  const v = parseOrThrow(hackathonSchema, input);
  if (await duplicate(v.officialUrl)) throw new HttpError(409, "An event with this official URL is already in the list.");
  return db.$transaction(async (tx) => {
    const e = await tx.hackathonEvent.create({ data: { ...dataOf(v), source: "MANUAL", state: "NEEDS_REVIEW", createdBy: actor.id, rewards: { create: v.rewards } } });
    await audit(tx, { actorId: actor.id, action: "hackathon.create", entity: "hackathon", entityId: e.id, after: { title: v.title }, ...meta });
    return { id: e.id };
  });
}

type Act = "save" | "approve" | "hide" | "review";
/** Save corrections, approve and publish, hide, or send back to review. Approve and save use the form values. */
export async function changeHackathon(actor: SessionAdmin, id: string, act: Act, input: unknown, meta: Meta = {}) {
  requireSuper(actor);
  const cur = await db.hackathonEvent.findUnique({ where: { id }, select: { id: true, state: true } });
  if (!cur) throw new HttpError(404, "That event does not exist.");
  const withForm = act === "save" || act === "approve";
  const v = withForm ? parseOrThrow(hackathonSchema, input) : null;
  // Approval keeps the banner on our side (DC-118); a failed download never blocks approval, the link stays.
  if (v && act === "approve" && v.bannerUrl && /^https:\/\//i.test(v.bannerUrl)) v.bannerUrl = (await downloadBanner(v.bannerUrl)) ?? v.bannerUrl;
  if (v && (await duplicate(v.officialUrl, id))) throw new HttpError(409, "Another event already uses this official URL.");
  const state = act === "approve" ? "APPROVED" : act === "hide" ? "HIDDEN" : act === "review" ? "NEEDS_REVIEW" : cur.state;
  await db.$transaction(async (tx) => {
    if (v) {
      await tx.hackathonReward.deleteMany({ where: { eventId: id } });
      await tx.hackathonEvent.update({ where: { id }, data: { ...dataOf(v), rewards: { create: v.rewards } } });
    }
    await tx.hackathonEvent.update({ where: { id }, data: { state, ...(act === "approve" ? { approvedBy: actor.id, approvedAt: new Date() } : {}) } });
    await audit(tx, { actorId: actor.id, action: `hackathon.${act}`, entity: "hackathon", entityId: id, before: { state: cur.state }, after: { state }, ...meta });
  });
  return { state };
}

export type BulkRowStatus = "ready" | "fix" | "skip";
/** One CSV row as the check step sees it (canvas 80). `raw` is kept only for rows that need a fix, so they can be downloaded, corrected and uploaded again. */
export type BulkRow = { row: number; status: BulkRowStatus; title: string; organizer: string; format: string; startsOn: string; message: string; raw?: Record<string, string> };
export type BulkCheck = { fileError?: string; rows: BulkRow[]; counts: { read: number; ready: number; fix: number; skip: number } };
export type BulkResult = { created: number; skipped: number; errors: { row: number; message: string }[]; fileError?: string; rows?: BulkRow[] };
export const BULK_COLUMNS = ["title", "organizer", "officialUrl", "format", "regStatus", "startsOn", "endsOn", "city", "country", "regDeadline", "description", "bannerUrl", "prizeKind", "currency", "prizeValue", "goodies"] as const;

type BulkFile = { name: string; type: string; bytes: Uint8Array };
type Checked = BulkCheck & { good: { row: number; data: HackathonInput }[] };

/** Bulk upload check (canvas 80): reads every row and says ready, needs a fix or skipped. Saves nothing. */
async function checkRows(file: BulkFile): Promise<Checked> {
  const none = (fileError: string): Checked => ({ fileError, rows: [], counts: { read: 0, ready: 0, fix: 0, skip: 0 }, good: [] });
  const check = checkCsvUpload(file);
  if (!check.ok) return none(check.error);
  const parsed = Papa.parse<Record<string, string>>(new TextDecoder().decode(file.bytes).replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim() });
  const need = ["title", "organizer", "officialUrl", "format", "regStatus", "startsOn", "endsOn"];
  const missing = need.filter((c) => !parsed.meta.fields?.includes(c));
  if (missing.length) return none(`The file needs these columns: ${missing.join(", ")}.`);
  if (parsed.data.length === 0) return none("The file has no rows.");
  if (parsed.data.length > MAX_CSV_ROWS) return none(`This file has ${parsed.data.length} rows. The limit is ${MAX_CSV_ROWS} rows. Split the file and upload it in parts.`);
  const rows: BulkRow[] = [];
  const good: Checked["good"] = [];
  const seen = new Set<string>();
  const existing = new Set((await db.hackathonEvent.findMany({ select: { officialUrl: true } })).map((e) => e.officialUrl));
  parsed.data.forEach((raw, i) => {
    const row = i + 2; // the header is line 1
    const clean = Object.fromEntries(BULK_COLUMNS.map((c) => [c, (raw[c] ?? "").trim()]));
    if (/^(true|yes|1)$/i.test(clean.goodies!)) clean.goodies = "true"; else clean.goodies = "";
    const show = { row, title: clean.title!, organizer: clean.organizer!, format: clean.format!, startsOn: clean.startsOn! };
    const r = hackathonSchema.safeParse({ ...clean, format: clean.format!.toUpperCase().replace(/[ -]/g, "_"), regStatus: clean.regStatus!.toUpperCase(), prizeKind: clean.prizeKind ? clean.prizeKind.toUpperCase().replace(/[ -]/g, "_") : undefined });
    if (!r.success) { rows.push({ ...show, status: "fix", message: r.error.issues[0]?.message ?? "This row is not valid.", raw: clean as Record<string, string> }); return; }
    if (existing.has(r.data.officialUrl) || seen.has(r.data.officialUrl)) { rows.push({ ...show, status: "skip", message: "Official URL is already listed" }); return; }
    seen.add(r.data.officialUrl);
    good.push({ row, data: r.data });
    rows.push({ ...show, status: "ready", message: "Will go to the review queue" });
  });
  const count = (s: BulkRowStatus) => rows.filter((x) => x.status === s).length;
  return { rows, good, counts: { read: rows.length, ready: count("ready"), fix: count("fix"), skip: count("skip") } };
}

export async function checkBulkHackathons(actor: SessionAdmin, file: BulkFile): Promise<BulkCheck> {
  requireSuper(actor);
  const { good: _good, ...out } = await checkRows(file);
  void _good;
  return out;
}

/** Bulk upload (canvas 61, 79 to 81): valid rows join the review queue; rows that repeat an official URL are skipped; bad rows are listed. Nothing is saved when the file itself is bad. */
export async function bulkImportHackathons(actor: SessionAdmin, file: BulkFile, meta: Meta = {}): Promise<BulkResult> {
  requireSuper(actor);
  const c = await checkRows(file);
  if (c.fileError) return { created: 0, skipped: 0, errors: [], fileError: c.fileError };
  if (c.good.length) {
    await db.$transaction(async (tx) => {
      for (const v of c.good) await tx.hackathonEvent.create({ data: { ...dataOf(v.data), source: "BULK", state: "NEEDS_REVIEW", createdBy: actor.id } });
      await audit(tx, { actorId: actor.id, action: "hackathon.bulk_upload", entity: "hackathon", after: { file: file.name, created: c.good.length, skipped: c.counts.skip, errors: c.counts.fix }, ...meta });
    });
  }
  const rows = c.rows.map((r) => (r.status === "ready" ? { ...r, message: "Waiting in the review queue" } : r));
  return { created: c.good.length, skipped: c.counts.skip, errors: c.rows.filter((r) => r.status === "fix").map((r) => ({ row: r.row, message: r.message })), rows };
}

/** Overview numbers (canvas 60) from approved events only. */
export async function hackathonOverview(actor: SessionAdmin, now = new Date()) {
  requireSuper(actor);
  const today = date(todayInIndia(now));
  const approved = await db.hackathonEvent.findMany({ where: { state: "APPROVED" }, select: { regStatus: true, startsOn: true, format: true, city: true, country: true } });
  const tally = (keys: string[]) => [...keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
  const where = (e: (typeof approved)[number]) => (e.format === "ONLINE" ? "Online" : [e.city, e.country].filter(Boolean).join(", ") || "Location not given");
  return {
    published: approved.length,
    upcoming: approved.filter((e) => e.startsOn > today).length,
    registrationOpen: approved.filter((e) => e.regStatus === "OPEN").length,
    closed: approved.filter((e) => e.regStatus === "CLOSED").length,
    ended: approved.filter((e) => e.regStatus === "ENDED").length,
    byFormat: tally(approved.map((e) => ({ ONLINE: "Online", IN_PERSON: "In person", HYBRID: "Hybrid" })[e.format] ?? e.format)),
    byLocation: tally(approved.map(where)),
    review: await db.hackathonEvent.count({ where: { state: "NEEDS_REVIEW" } }),
  };
}
