import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/server/audit";
import { verifySvixSignature } from "./svix";

const MAX_BODY = 64 * 1024;

export type WebhookInput = { rawBody: string; id: string; timestamp: string; signature: string; secret: string | undefined; nowSeconds?: number };
export type WebhookResult = { status: number; body: { ok?: true; error?: string } };

/**
 * Resend webhook [doc: resend.com/docs/webhooks, Svix signature]. Refuses everything until a signing secret is set, checks the
 * signature over the raw body, then marks the invite email Bounced. Delivery is at-least-once, so every step is safe to repeat.
 * Unknown emails and other event types are acknowledged (200) so the provider stops retrying.
 */
export async function handleResendWebhook(i: WebhookInput): Promise<WebhookResult> {
  if (!i.secret) return { status: 503, body: { error: "Webhook is not configured" } };
  if (i.rawBody.length > MAX_BODY) return { status: 413, body: { error: "Body too large" } };
  if (!verifySvixSignature({ id: i.id, timestamp: i.timestamp, signature: i.signature, body: i.rawBody, secret: i.secret, nowSeconds: i.nowSeconds })) return { status: 401, body: { error: "Bad signature" } };
  let ev: { type?: unknown; data?: { email_id?: unknown; bounce?: { type?: unknown } } };
  try {
    ev = JSON.parse(i.rawBody);
  } catch {
    return { status: 400, body: { error: "Invalid JSON" } };
  }
  if (ev.type !== "email.bounced" || typeof ev.data?.email_id !== "string") return { status: 200, body: { ok: true } };
  const bounceType = typeof ev.data.bounce?.type === "string" ? ev.data.bounce.type.slice(0, 40) : null;
  const msg = await db.emailMessage.findUnique({ where: { providerMessageId: ev.data.email_id } });
  if (!msg || msg.status === "BOUNCED") return { status: 200, body: { ok: true } };
  await db.$transaction(async (tx) => {
    await tx.emailMessage.update({ where: { id: msg.id }, data: { status: "BOUNCED", bounceType } });
    await audit(tx, { actorId: null, action: "seat.invite_bounced", entity: "member", entityId: msg.memberId, after: { bounceType } });
  });
  return { status: 200, body: { ok: true } };
}
