import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { osfEmailSchema, osfTemplates, outreachBatchSchema, type OsfTemplate } from "@/lib/validation/osf-email";
import { hit } from "./auth/rate-limit";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { emailAssets, osfLoungeCode, osfOutreachInvite, osfSpeakerPitchAlert, osfSpeakerPitchReceived, type Email } from "./email/templates";
import { normaliseEmail } from "./identity/resolve";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";
import { hookSign, hookValid } from "./signed-hook";

// One sends every email for the OSF site (DC-231, docs/OSF_CENTRAL_EMAIL_BRIEF.md). OSF sends a signed request with a template name and facts;
// it never sends a subject or HTML. A request is answered once per idempotency key. The recipient address is never stored or logged.
export type OsfMailDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; flags?: RuntimeFlags; origin?: string; now?: Date };
export type HookResult = { status: number; body: Record<string, unknown> };

const MINUTE = 60_000;
const STALE_CLAIM_MS = 5 * MINUTE;
const SINGLE_PER_MINUTE = 300;
const BATCH_PER_MINUTE = 30;

const tooMany: HookResult = { status: 429, body: { ok: false, error: "Too many requests." } };
const notSetUp: HookResult = { status: 503, body: { ok: false, error: "Not set up." } };
const badSig: HookResult = { status: 401, body: { ok: false, error: "Bad signature." } };

function render(template: OsfTemplate, data: unknown): Email | null {
  const v = osfTemplates[template].safeParse(data);
  if (!v.success) return null;
  switch (template) {
    case "osf_lounge_code": return osfLoungeCode(v.data as Parameters<typeof osfLoungeCode>[0]);
    case "osf_speaker_pitch_received": return osfSpeakerPitchReceived(v.data as Parameters<typeof osfSpeakerPitchReceived>[0]);
    case "osf_speaker_pitch_alert": return osfSpeakerPitchAlert(v.data as Parameters<typeof osfSpeakerPitchAlert>[0]);
  }
}

/** Claim the key. fresh = this call must send; otherwise the earlier call already did (or is doing it). A failed or abandoned claim may be taken again. */
async function claim(key: string, template: string, campaignId: string | null, now: Date): Promise<{ id: string; fresh: boolean }> {
  try {
    const r = await db.osfEmail.create({ data: { idempotencyKey: key, template, campaignId, status: "QUEUED" }, select: { id: true } });
    return { id: r.id, fresh: true };
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== "P2002") throw e;
    const row = await db.osfEmail.findUniqueOrThrow({ where: { idempotencyKey: key }, select: { id: true, status: true, updatedAt: true } });
    const retry = row.status === "FAILED" || (row.status === "QUEUED" && now.getTime() - row.updatedAt.getTime() > STALE_CLAIM_MS);
    if (!retry) return { id: row.id, fresh: false };
    const r = await db.osfEmail.updateMany({ where: { id: row.id, status: row.status, updatedAt: row.updatedAt }, data: { status: "QUEUED" } }); // two retries cannot both win
    return { id: row.id, fresh: r.count === 1 };
  }
}

type Outcome = "sent" | "suppressed" | "skipped_env" | "failed" | "invalid";

async function deliver(id: string, msg: EmailMessage, deps: OsfMailDeps): Promise<{ outcome: Outcome; reason?: string }> {
  if (!zoomMayRegister(deps.flags ?? runtimeFlags(), { email: msg.to.email, isTest: false })) {
    await db.osfEmail.update({ where: { id }, data: { status: "SUPPRESSED" } });
    console.warn("osf email: not sent, this environment may not email this address"); // no address in the log
    return { outcome: "skipped_env" };
  }
  const res = await (deps.mail ?? sendEmail)(msg);
  if (res.ok) {
    await db.osfEmail.update({ where: { id }, data: { status: "SENT", providerMessageId: res.id === "unknown" ? null : res.id } });
    return { outcome: "sent" };
  }
  if (res.reason === "suppressed") { await db.osfEmail.update({ where: { id }, data: { status: "SUPPRESSED" } }); return { outcome: "suppressed" }; }
  await db.osfEmail.update({ where: { id }, data: { status: "FAILED" } });
  console.warn(`osf email: not sent, reason ${res.reason}`);
  return { outcome: res.reason === "invalid_message" ? "invalid" : "failed", reason: res.reason };
}

function parseSigned(i: { rawBody: string; signature: string | null; secret: string | undefined }): HookResult | { json: unknown } {
  if (!i.secret) return notSetUp;
  if (!hookValid(i.secret, i.rawBody, i.signature)) return badSig;
  try { return { json: JSON.parse(i.rawBody) }; } catch { return { status: 400, body: { ok: false, error: "Not JSON." } }; }
}

/** POST /api/osf/email: one email from a fixed template. */
export async function handleOsfEmail(i: { rawBody: string; signature: string | null; secret: string | undefined }, deps: OsfMailDeps = {}): Promise<HookResult> {
  const p = parseSigned(i);
  if ("status" in p) return p;
  const v = osfEmailSchema.safeParse(p.json);
  if (!v.success) return { status: 400, body: { ok: false, error: "Invalid request." } };
  let mail: Email | null = null;
  try { mail = render(v.data.template, v.data.data); } catch { mail = null; } // a template that cannot be built from these facts is a bad request, not a server error
  if (!mail) return { status: 400, body: { ok: false, error: "Invalid data for this template." } };
  const now = deps.now ?? new Date();
  if (!(await hit("osfmail:single", SINGLE_PER_MINUTE, MINUTE, now))) return tooMany;

  const c = await claim(v.data.idempotencyKey, v.data.template, null, now);
  if (!c.fresh) return { status: 202, body: { ok: true, id: c.id } };
  const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
  const r = await deliver(c.id, { to: { email: v.data.to, ...(v.data.toName ? { name: v.data.toName } : {}) }, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: v.data.idempotencyKey }, deps);
  if (r.outcome === "suppressed") return { status: 422, body: { ok: false, error: "suppressed" } };
  if (r.outcome === "invalid") return { status: 400, body: { ok: false, error: "Invalid request." } };
  if (r.outcome === "failed") return { status: r.reason === "not_configured" ? 503 : 502, body: { ok: false, error: "Could not send." } };
  return { status: 202, body: { ok: true, id: c.id } };
}

// ───────── Outreach campaigns (the invitation batches) ─────────

export const unsubscribeToken = (secret: string, emailKey: string, emailId: string) => {
  const payload = Buffer.from(JSON.stringify([emailKey, emailId])).toString("base64url");
  return `${payload}.${hookSign(secret, `unsubscribe:${payload}`)}`;
};

export function readUnsubscribeToken(secret: string, token: string): { emailKey: string; emailId: string } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !hookValid(secret, `unsubscribe:${payload}`, sig)) return null;
  try {
    const [emailKey, emailId] = JSON.parse(Buffer.from(payload, "base64url").toString()) as [unknown, unknown];
    return typeof emailKey === "string" && typeof emailId === "string" ? { emailKey, emailId } : null;
  } catch { return null; }
}

/** POST /api/osf/email/batch: up to OUTREACH_BATCH_MAX recipients of one campaign, sent one after another with a one-click unsubscribe link. */
export async function handleOsfBatch(i: { rawBody: string; signature: string | null; secret: string | undefined }, deps: OsfMailDeps = {}): Promise<HookResult> {
  const p = parseSigned(i);
  if ("status" in p) return p;
  const v = outreachBatchSchema.safeParse(p.json);
  if (!v.success) return { status: 400, body: { ok: false, error: "Invalid request." } };
  const now = deps.now ?? new Date();
  if (!(await hit("osfmail:batch", BATCH_PER_MINUTE, MINUTE, now))) return tooMany;
  const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;

  await db.osfCampaign.upsert({ where: { campaignId: v.data.campaignId }, update: {}, create: { campaignId: v.data.campaignId, subject: v.data.subject, body: v.data.body } }); // the first subject and body of a campaign stay
  const camp = await db.osfCampaign.findUniqueOrThrow({ where: { campaignId: v.data.campaignId } });
  const counts = { sent: 0, duplicate: 0, suppressed: 0, failed: 0 };
  for (const r of v.data.recipients) {
    const c = await claim(r.idempotencyKey, v.data.template, v.data.campaignId, now);
    if (!c.fresh) { counts.duplicate++; continue; }
    const url = `${origin}/unsubscribe?t=${unsubscribeToken(i.secret!, normaliseEmail(r.to), c.id)}`;
    const mail = osfOutreachInvite({ subject: camp.subject, body: camp.body, unsubscribeUrl: url });
    const o = await deliver(c.id, {
      to: { email: r.to, ...(r.toName ? { name: r.toName } : {}) }, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: r.idempotencyKey, bulk: true,
      headers: { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }, deps);
    if (o.outcome === "sent") counts.sent++; else if (o.outcome === "suppressed" || o.outcome === "skipped_env") counts.suppressed++; else counts.failed++;
  }
  return { status: 200, body: { ok: true, ...counts } };
}

/** GET /api/osf/email/status?campaign=<id>: where every email of a campaign stands. Signed: the signature is the HMAC of the campaign id. */
export async function handleOsfStatus(i: { campaignId: string | null; cursor: string | null; signature: string | null; secret: string | undefined }): Promise<HookResult> {
  if (!i.secret) return notSetUp;
  if (!i.campaignId || !hookValid(i.secret, i.campaignId, i.signature)) return badSig;
  const rows = await db.osfEmail.findMany({ where: { campaignId: i.campaignId }, orderBy: { id: "asc" }, take: 2001, ...(i.cursor ? { cursor: { id: i.cursor }, skip: 1 } : {}), select: { id: true, idempotencyKey: true, status: true } });
  const page = rows.slice(0, 2000);
  const grouped = await db.osfEmail.groupBy({ by: ["status"], where: { campaignId: i.campaignId }, _count: { _all: true } });
  return { status: 200, body: { ok: true, campaign: i.campaignId, counts: Object.fromEntries(grouped.map((g) => [g.status, g._count._all])), recipients: page.map((r) => ({ idempotencyKey: r.idempotencyKey, status: r.status })), nextCursor: rows.length > 2000 ? page[page.length - 1]!.id : null } };
}

/** A person unsubscribes from invitations. A bounce or complaint on file is kept as it is. */
export async function unsubscribe(secret: string, token: string): Promise<boolean> {
  const t = readUnsubscribeToken(secret, token);
  if (!t) return false;
  await db.emailSuppression.upsert({ where: { emailKey: t.emailKey }, update: {}, create: { emailKey: t.emailKey, reason: "UNSUBSCRIBE" } });
  await db.osfEmail.updateMany({ where: { id: t.emailId }, data: { status: "UNSUBSCRIBED" } });
  return true;
}
