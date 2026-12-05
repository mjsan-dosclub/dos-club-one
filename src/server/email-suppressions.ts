import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { emailProblemText } from "@/lib/email-problem";
import { normalizeEmail } from "@/lib/normalize";
import { sendEmail, type EmailMessage, type SendResult } from "@/server/email/send";
import { normaliseEmail } from "@/server/identity/resolve";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

// The addresses we never send email to (DC-157, DC-159): they bounced for good or marked a message as spam.
// Only a Super Admin sees or changes the list. Removing an address lets email go to it again, so it is logged.
export const PAGE_STEP = 20;

function requireSuperAdmin(actor: SessionAdmin) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage the blocked email list");
}

export type SuppressionRow = { id: string; email: string; reason: "BOUNCE" | "COMPLAINT"; bounceType: string | null; createdAt: string };
export type SuppressionList = { rows: SuppressionRow[]; total: number; counts: { all: number; bounce: number; complaint: number } };

export async function listSuppressions(actor: SessionAdmin, q: { q?: string; reason?: "BOUNCE" | "COMPLAINT"; n?: number } = {}): Promise<SuppressionList> {
  requireSuperAdmin(actor);
  const find = q.q?.trim().toLowerCase();
  const where = { ...(find ? { emailKey: { contains: find } } : {}), ...(q.reason ? { reason: q.reason } : {}) };
  const [rows, total, bounce, complaint] = await Promise.all([
    db.emailSuppression.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: Math.min(Math.max(q.n ?? PAGE_STEP, 1), 500) }),
    db.emailSuppression.count({ where }),
    db.emailSuppression.count({ where: { reason: "BOUNCE" } }),
    db.emailSuppression.count({ where: { reason: "COMPLAINT" } }),
  ]);
  return {
    rows: rows.map((r) => ({ id: r.id, email: r.emailKey, reason: r.reason === "COMPLAINT" ? "COMPLAINT" : "BOUNCE", bounceType: r.bounceType, createdAt: r.createdAt.toISOString() })),
    total,
    counts: { all: bounce + complaint, bounce, complaint },
  };
}

/** Lets email go to the address again. The invite email history is untouched; the address is blocked again if it bounces or complains again. */
export async function removeSuppression(actor: SessionAdmin, id: string, meta: { ip?: string; userAgent?: string | null }) {
  requireSuperAdmin(actor);
  const row = await db.emailSuppression.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, "That address is not on the list any more");
  await db.$transaction(async (tx) => {
    await tx.emailSuppression.delete({ where: { id } });
    await audit(tx, { actorId: actor.id, action: "email.unblock", entity: "email_suppression", entityId: id, after: { emailKey: normaliseEmail(row.emailKey), reason: row.reason, bounceType: row.bounceType }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

// ---- Email delivery test ----
/** Removes one test record from the page. It does not touch the blocked list. Logged. */
export async function deleteEmailTest(actor: SessionAdmin, id: string, meta: { ip?: string; userAgent?: string | null }) {
  requireSuperAdmin(actor);
  const row = await db.emailTest.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, "That test record is not there any more");
  await db.$transaction(async (tx) => {
    await tx.emailTest.delete({ where: { id } });
    await audit(tx, { actorId: actor.id, action: "email.test.delete", entity: "email_test", entityId: id, before: { to: row.toEmail, status: row.status }, ip: meta.ip, userAgent: meta.userAgent });
  });
}

export const TEST_SUBJECT = "DOS Club One: email delivery test";
export const TEST_TEXT = "This is a test email from DOS Club One to check that our email reaches your inbox. If you can read it, delivery works. No action is needed.";
export const TEST_HTML = `<p>${TEST_TEXT}</p>`;
export const TEST_LIMIT_PER_HOUR = 10;
const testAddress = z.preprocess(normalizeEmail, z.email({ error: "Enter a valid email address" }));

export type EmailTestRow = { id: string; to: string; status: "SENT" | "DELIVERED" | "BOUNCED" | "COMPLAINT" | "FAILED"; detail: string | null; createdAt: string };

/** Sends the fixed test message to one address and records it. The status then follows the SES delivery, bounce and complaint notices. */
export async function sendTestEmail(actor: SessionAdmin, rawTo: unknown, deps: { mail?: (m: EmailMessage) => Promise<SendResult>; now?: Date } = {}): Promise<EmailTestRow> {
  requireSuperAdmin(actor);
  const p = testAddress.safeParse(rawTo);
  if (!p.success) throw new HttpError(400, "Enter a valid email address");
  const now = deps.now ?? new Date();
  if ((await db.emailTest.count({ where: { sentById: actor.id, createdAt: { gte: new Date(now.getTime() - 3600_000) } } })) >= TEST_LIMIT_PER_HOUR) throw new HttpError(429, `You can send ${TEST_LIMIT_PER_HOUR} test emails an hour. Try again later.`);
  const res = await (deps.mail ?? sendEmail)({ to: { email: p.data }, subject: TEST_SUBJECT, text: TEST_TEXT, html: TEST_HTML });
  const row = await db.emailTest.create({
    data: { toEmail: p.data, sentById: actor.id, ...(res.ok ? { status: "SENT", providerMessageId: res.id } : { status: "FAILED", detail: emailProblemText(res.reason) }) },
  });
  return view(row);
}

const view = (r: { id: string; toEmail: string; status: string; detail: string | null; createdAt: Date }): EmailTestRow => ({ id: r.id, to: r.toEmail, status: r.status as EmailTestRow["status"], detail: r.detail, createdAt: r.createdAt.toISOString() });

export async function listEmailTests(actor: SessionAdmin, take = 10): Promise<EmailTestRow[]> {
  requireSuperAdmin(actor);
  return (await db.emailTest.findMany({ orderBy: { createdAt: "desc" }, take })).map(view);
}
