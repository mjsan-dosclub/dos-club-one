import "server-only";
import { db } from "@/lib/db";
import { byText, like, paginate, type Page } from "@/lib/list";
import { toCsv } from "@/lib/csv-export";
import { pitchListSchema, pitchStatusSchema, type PitchStatus, type ThankYouState } from "@/lib/validation/pitch";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { speakerThankYou } from "./email/templates";
import { HttpError } from "./http";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";
import { parseOrThrow } from "./validate";

// Speaker pitches (M4, OSF speaker-applications.js and SpeakerApplicationsPage). The admin side: list, detail, status, thank-you email, trash.
// Pitches reach this table from the OSF public form (see DC-058 A, OQ-45); here the team works them.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage speaker pitches");
};
const day = (d: Date) => d.toISOString().slice(0, 10);

export type PitchRow = {
  id: number; name: string; email: string; mobile_number: string | null; title: string; domain: string | null; domain_label: string | null; speaker_role: string | null; company: string | null;
  role_company: string; status: PitchStatus; created_at: string; deleted_at: string | null;
};
export type PitchDetail = PitchRow & {
  link: string | null; abstract: string; preferred_fridays: string[]; preferred_call_time: string | null; updated_at: string;
  thank_you_status: ThankYouState; thank_you_attempted_at: string | null; thank_you_sent_at: string | null; thank_you_error: string | null;
};

const detailOf = async (where: { id?: number } = {}): Promise<PitchDetail[]> => {
  const [rows, domains] = await Promise.all([db.osfSpeakerApplications.findMany({ where }), db.osfDomains.findMany({ select: { key: true, label: true } })]);
  const label = new Map(domains.map((d) => [d.key, d.label]));
  return rows.map((a) => ({
    id: a.id, name: a.name, email: a.email, mobile_number: a.mobile_number, title: a.title, domain: a.domain, domain_label: a.domain ? (label.get(a.domain) ?? a.domain) : null,
    speaker_role: a.speaker_role, company: a.company, role_company: a.role_company, status: a.status as PitchStatus, created_at: a.created_at.toISOString(), deleted_at: a.deleted_at?.toISOString() ?? null,
    link: a.link, abstract: a.abstract, preferred_fridays: a.preferred_fridays.map(day), preferred_call_time: a.preferred_call_time, updated_at: a.updated_at.toISOString(),
    thank_you_status: a.thank_you_status as ThankYouState, thank_you_attempted_at: a.thank_you_attempted_at?.toISOString() ?? null, thank_you_sent_at: a.thank_you_sent_at?.toISOString() ?? null, thank_you_error: a.thank_you_error,
  }));
};

const istStart = (d: string) => new Date(`${d}T00:00:00+05:30`).toISOString();
const istNextDay = (d: string) => new Date(new Date(`${d}T00:00:00+05:30`).getTime() + 86_400_000).toISOString();

export async function listPitches(actor: SessionAdmin, rawQuery: unknown, o: { trash?: boolean } = {}): Promise<Page<PitchRow>> {
  requireSuper(actor);
  const q = parseOrThrow(pitchListSchema, rawQuery);
  const from = q.from ? istStart(q.from) : null;
  const to = q.to ? istNextDay(q.to) : null;
  let rows = (await detailOf()).filter((a) =>
    (o.trash ? a.deleted_at !== null : a.deleted_at === null) && (q.status === "all" || a.status === q.status) && (!q.domain || a.domain === q.domain) &&
    (!from || a.created_at >= from) && (!to || a.created_at < to) &&
    (!q.search || [a.name, a.email, a.mobile_number, a.title, a.speaker_role, a.company, a.role_company].some((v) => like(v, q.search!))));
  const cmp: Record<string, (a: PitchRow, b: PitchRow) => number> = {
    newest: (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id, oldest: (a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id,
    name: (a, b) => byText(a.name, b.name) || a.id - b.id, name_desc: (a, b) => byText(b.name, a.name) || b.id - a.id,
    title: (a, b) => byText(a.title, b.title) || a.id - b.id, title_desc: (a, b) => byText(b.title, a.title) || b.id - a.id,
    company: (a, b) => (a.company === null ? 1 : b.company === null ? -1 : byText(a.company, b.company)) || a.id - b.id,
    company_desc: (a, b) => (a.company === null ? 1 : b.company === null ? -1 : byText(b.company, a.company)) || b.id - a.id,
  };
  rows = [...rows].sort(cmp[q.sort]!);
  return { data: paginate(rows, q.page, q.page_size), total: rows.length, page: q.page, page_size: q.page_size };
}

export async function pitchesCsv(actor: SessionAdmin, rawQuery: unknown, o: { trash?: boolean } = {}): Promise<string> {
  const base = { ...(rawQuery as object), page_size: 50 };
  const first = await listPitches(actor, { ...base, page: 1 }, o);
  const rows = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / 50); page++) rows.push(...(await listPitches(actor, { ...base, page }, o)).data);
  const details = new Map((await detailOf()).map((d) => [d.id, d]));
  return toCsv(["Name", "Role", "Company", "Original role & company", "Mobile number", "Email", "LinkedIn / legacy submitted link", "Domain", "Session title", "Callback window (IST)", "Status", "Received (UTC)"],
    rows.map((r) => { const d = details.get(r.id)!; return [r.name, r.speaker_role ?? "", r.company ?? "", r.role_company, r.mobile_number ?? "", r.email, d.link ?? "", r.domain_label ?? "", r.title, d.preferred_call_time ?? "", r.status, r.created_at]; }));
}

export async function getPitch(actor: SessionAdmin, id: number): Promise<PitchDetail | null> {
  requireSuper(actor);
  return (await detailOf({ id }))[0] ?? null;
}

/** The count shown beside Speaker pitches in the menu: new and not in the trash. */
export async function newPitchCount(actor: SessionAdmin): Promise<number> {
  requireSuper(actor);
  return db.osfSpeakerApplications.count({ where: { status: "new", deleted_at: null } });
}

export async function setPitchStatus(actor: SessionAdmin, id: number, rawStatus: unknown, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  const { status } = parseOrThrow(pitchStatusSchema, { status: rawStatus });
  await db.$transaction(async (tx) => {
    const r = await tx.osfSpeakerApplications.updateMany({ where: { id, deleted_at: null }, data: { status, updated_at: new Date() } });
    if (r.count === 0) throw new HttpError(404, "Active enquiry not found.");
    await audit(tx, { actorId: actor.id, action: "pitch.status", entity: "speaker_pitch", entityId: String(id), after: { status }, ...meta });
  });
}

export async function trashPitch(actor: SessionAdmin, id: number, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    const r = await tx.osfSpeakerApplications.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
    if (r.count === 0) throw new HttpError(404, "Active enquiry not found.");
    // A thank-you still waiting in the queue is cancelled with the enquiry.
    await tx.osfSpeakerApplications.updateMany({ where: { id, thank_you_status: "pending" }, data: { thank_you_status: "skipped", thank_you_error: "Queued thank-you cancelled when this enquiry was moved to Trash." } });
    await audit(tx, { actorId: actor.id, action: "pitch.trash", entity: "speaker_pitch", entityId: String(id), ...meta });
  });
}

export async function restorePitch(actor: SessionAdmin, id: number, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    const r = await tx.osfSpeakerApplications.updateMany({ where: { id, deleted_at: { not: null } }, data: { deleted_at: null, updated_at: new Date() } });
    if (r.count === 0) throw new HttpError(404, "Trashed enquiry not found.");
    await audit(tx, { actorId: actor.id, action: "pitch.restore", entity: "speaker_pitch", entityId: String(id), ...meta });
  });
}

export async function deletePitchPermanently(actor: SessionAdmin, id: number, confirmation: unknown, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  if (String(confirmation ?? "").trim() !== "DELETE PERMANENTLY") throw new HttpError(400, "Please confirm permanent deletion.");
  await db.$transaction(async (tx) => {
    const r = await tx.osfSpeakerApplications.deleteMany({ where: { id, deleted_at: { not: null } } });
    if (r.count === 0) throw new HttpError(404, "Trashed enquiry not found.");
    await audit(tx, { actorId: actor.id, action: "pitch.delete", entity: "speaker_pitch", entityId: String(id), ...meta });
  });
}

/** The trash as it is now, up to 10,000 ids. Emptying deletes only this reviewed list, never something trashed meanwhile. */
export async function trashIds(actor: SessionAdmin): Promise<number[]> {
  requireSuper(actor);
  return (await db.osfSpeakerApplications.findMany({ where: { deleted_at: { not: null } }, select: { id: true }, orderBy: { id: "asc" }, take: 10_000 })).map((r) => r.id);
}

export async function emptyTrash(actor: SessionAdmin, confirmation: unknown, ids: number[], meta: Meta = {}): Promise<{ deleted: number }> {
  requireSuper(actor);
  if (String(confirmation ?? "").trim() !== "EMPTY TRASH" || !Array.isArray(ids) || ids.length > 10_000 || ids.some((i) => !Number.isInteger(i) || i < 1)) throw new HttpError(400, "Please confirm the enquiries to permanently delete.");
  return db.$transaction(async (tx) => {
    const r = await tx.osfSpeakerApplications.deleteMany({ where: { deleted_at: { not: null }, id: { in: ids } } });
    await audit(tx, { actorId: actor.id, action: "pitch.empty_trash", entity: "speaker_pitch", after: { deleted: r.count }, ...meta });
    return { deleted: r.count };
  });
}

/** Queue the thank-you email: only when none is pending, sending or sent (a failed or skipped one can be retried). */
export async function queueThankYou(actor: SessionAdmin, id: number, meta: Meta = {}): Promise<void> {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    const r = await tx.osfSpeakerApplications.updateMany({ where: { id, deleted_at: null, thank_you_status: { in: ["not_requested", "failed", "skipped"] } }, data: { thank_you_status: "pending", thank_you_error: null } });
    if (r.count === 0) throw new HttpError(409, "This enquiry is missing, trashed, already queued, sent, or has an uncertain delivery outcome. Please refresh and check its email status.");
    await audit(tx, { actorId: actor.id, action: "pitch.thank_you_queued", entity: "speaker_pitch", entityId: String(id), ...meta });
  });
}

export type ThankYouDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; flags?: RuntimeFlags; now?: () => Date };

/** Sends queued thank-you emails (OSF speaker-receipts.js). Never sends twice: a send that may have gone out but was not confirmed is marked Unknown, not retried. */
export async function processThankYous(limit = 10, deps: ThankYouDeps = {}): Promise<{ sent: number }> {
  const flags = deps.flags ?? runtimeFlags();
  const now = deps.now ?? (() => new Date());
  const send = deps.mail ?? sendEmail;
  await db.osfSpeakerApplications.updateMany({
    where: { thank_you_status: "sending", thank_you_attempted_at: { lt: new Date(now().getTime() - 15 * 60_000) } },
    data: { thank_you_status: "unknown", thank_you_error: "Delivery outcome is uncertain after an interrupted send. Please check the email provider before sending again." },
  });
  let sent = 0;
  for (let i = 0; i < limit; i++) {
    const next = await db.osfSpeakerApplications.findFirst({ where: { thank_you_status: "pending", deleted_at: null }, orderBy: { id: "asc" } });
    if (!next) break;
    const claimed = await db.osfSpeakerApplications.updateMany({ where: { id: next.id, thank_you_status: "pending" }, data: { thank_you_status: "sending", thank_you_attempted_at: now(), thank_you_error: null } });
    if (claimed.count === 0) continue;
    const finish = (status: ThankYouState, error: string | null, messageId: string | null = null) =>
      db.osfSpeakerApplications.updateMany({ where: { id: next.id, thank_you_status: "sending" }, data: { thank_you_status: status, thank_you_sent_at: status === "sent" ? now() : null, thank_you_message_id: messageId, thank_you_error: error } });
    if (!zoomMayRegister(flags, { email: next.email, isTest: false })) { await finish("skipped", "Test recipient is not allowlisted."); continue; }
    const domain = next.domain ? await db.osfDomains.findUnique({ where: { key: next.domain }, select: { label: true } }) : null;
    const mail = speakerThankYou({ name: next.name, title: next.title, domainLabel: domain?.label, callTime: next.preferred_call_time });
    let res: SendResult | null = null;
    try { res = await send({ to: { email: next.email, name: next.name }, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: `speaker-thank-you-${next.id}` }); } catch { res = null; }
    if (res?.ok) { sent++; await finish("sent", null, res.id.slice(0, 200)); }
    // Rejected or not sent at all: safe to retry. A transport failure or server error may still have gone out, so it stays Unknown.
    else if (res && (res.reason === "rejected" || res.reason === "rate_limited" || res.reason === "suppressed" || res.reason === "not_configured" || res.reason === "invalid_message")) await finish("failed", res.reason === "not_configured" ? "The email service is not set up yet." : `The email provider did not accept the thank-you email (${res.reason}). Please check the sending account before retrying.`);
    else await finish("unknown", "The email provider did not confirm acceptance. Check the provider before retrying.");
  }
  return { sent };
}
