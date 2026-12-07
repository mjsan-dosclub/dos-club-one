import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/server/audit";
import { normaliseEmail } from "@/server/identity/resolve";
import { isSnsHost, verifySnsSignature, type SnsMessage } from "./sns";

const MAX_BODY = 256 * 1024;

export type SesHookInput = { rawBody: string; topicArn: string | undefined; fetch?: typeof fetch };
export type SesHookResult = { status: number; body: { ok?: true; error?: string } };

type Recipient = { emailAddress?: unknown };
type SesEvent = {
  notificationType?: unknown;
  eventType?: unknown;
  mail?: { messageId?: unknown };
  bounce?: { bounceType?: unknown; bouncedRecipients?: Recipient[] };
  complaint?: { complainedRecipients?: Recipient[] };
};

const emails = (r: Recipient[] | undefined) => (Array.isArray(r) ? r.map((x) => x?.emailAddress).filter((e): e is string => typeof e === "string" && e.length < 320) : []);

/**
 * AWS SES bounce and complaint notices, delivered by an SNS topic (DC-157, OQ-111). Refuses everything until SES_SNS_TOPIC_ARN is
 * set, checks the SNS signature (certificate fetched only from an amazonaws.com SNS address) and that the notice is from our own
 * topic. A permanent or undetermined bounce, or a complaint, puts the address on the suppression list so we never send to it
 * again; a temporary bounce (full mailbox) is only recorded. The invite email is marked Bounced so the admin sees it on Seats.
 * Delivery is at-least-once, so every step is safe to repeat. A Delivery notice marks a Super Admin test email Delivered. Other notice types are acknowledged (200).
 */
/** A refused notice leaves one log line with its reason, so a status that never changes can be traced in the logs. Never the topic, an address or the message. */
function refuse(status: number, reason: string, error: string): SesHookResult {
  console.warn(`ses notice refused (${status}): ${reason}`);
  return { status, body: { error } };
}

export async function handleSesHook(i: SesHookInput): Promise<SesHookResult> {
  if (!i.topicArn) return refuse(503, "SES_SNS_TOPIC_ARN is not set", "Webhook is not configured");
  if (i.rawBody.length > MAX_BODY) return refuse(413, "the body is too large", "Body too large");
  let m: SnsMessage;
  try {
    m = JSON.parse(i.rawBody);
  } catch {
    return refuse(400, "the body is not JSON", "Invalid JSON");
  }
  if (!m || typeof m !== "object" || m.TopicArn !== i.topicArn) return refuse(403, "the notice is from another topic than SES_SNS_TOPIC_ARN", "Unknown topic");
  if (!m.SigningCertURL || !isSnsHost(m.SigningCertURL)) return refuse(401, "the signing certificate is not an amazonaws.com address", "Bad signature");
  const doFetch = i.fetch ?? fetch;
  let cert: string;
  try {
    const r = await doFetch(m.SigningCertURL, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return refuse(401, "the signing certificate could not be read", "Bad signature");
    cert = await r.text();
  } catch {
    return refuse(503, "the signing certificate could not be fetched", "Could not check the signature"); // SNS retries
  }
  if (!verifySnsSignature(m, cert)) return refuse(401, "the signature did not check out", "Bad signature");

  if (m.Type === "SubscriptionConfirmation") {
    if (!m.SubscribeURL || !isSnsHost(m.SubscribeURL)) return refuse(400, "the subscribe address is not an SNS address", "Bad subscribe address");
    try {
      await doFetch(m.SubscribeURL, { signal: AbortSignal.timeout(10_000) });
    } catch {
      return refuse(503, "the subscription could not be confirmed", "Could not confirm");
    }
    return { status: 200, body: { ok: true } };
  }
  if (m.Type !== "Notification" || typeof m.Message !== "string") return { status: 200, body: { ok: true } };

  let ev: SesEvent;
  try {
    ev = JSON.parse(m.Message);
  } catch {
    return { status: 200, body: { ok: true } };
  }
  const kind = ev.notificationType ?? ev.eventType;
  const messageId = typeof ev.mail?.messageId === "string" ? ev.mail.messageId : null;
  let matched = 0;
  if (kind === "Delivery" && messageId) {
    matched += (await db.emailTest.updateMany({ where: { providerMessageId: messageId, status: "SENT" }, data: { status: "DELIVERED" } })).count;
    matched += (await db.osfEmail.updateMany({ where: { providerMessageId: messageId, status: "SENT" }, data: { status: "DELIVERED" } })).count; // email asked for by the OSF site (DC-231)
  }
  if (kind === "Bounce") {
    const bounceType = typeof ev.bounce?.bounceType === "string" ? ev.bounce.bounceType.slice(0, 40) : "Undetermined";
    await record(messageId, emails(ev.bounce?.bouncedRecipients), bounceType, bounceType === "Transient" ? null : "BOUNCE");
  } else if (kind === "Complaint") {
    await record(messageId, emails(ev.complaint?.complainedRecipients), "Complaint", "COMPLAINT");
  }
  const type = typeof kind === "string" ? kind.slice(0, 30).replace(/[^A-Za-z ]/g, "") : "unknown";
  console.info(`ses notice accepted: ${type}${kind === "Delivery" ? (matched ? `, matched ${matched}` : ", no waiting test or OSF email matched") : ""}`);
  return { status: 200, body: { ok: true } };
}

async function record(messageId: string | null, addresses: string[], bounceType: string, suppress: "BOUNCE" | "COMPLAINT" | null) {
  if (messageId && (suppress || bounceType === "Transient")) await db.osfEmail.updateMany({ where: { providerMessageId: messageId }, data: { status: bounceType === "Complaint" ? "COMPLAINED" : "BOUNCED" } });
  if (messageId) await db.emailTest.updateMany({ where: { providerMessageId: messageId }, data: bounceType === "Complaint" ? { status: "COMPLAINT", detail: "The receiver marked it as spam." } : { status: "BOUNCED", detail: `${bounceType} bounce: the address did not accept it.` } });
  if (suppress) {
    for (const a of addresses) await db.emailSuppression.upsert({ where: { emailKey: normaliseEmail(a) }, update: {}, create: { emailKey: normaliseEmail(a), reason: suppress, bounceType } });
  }
  if (messageId && bounceType !== "Complaint") await db.chapterNotice.updateMany({ where: { providerMessageId: messageId }, data: { bounced: true } }); // the renewal reminder on board 97 (DC-206)
  const msg = messageId ? await db.emailMessage.findUnique({ where: { providerMessageId: messageId } }) : null;
  if (!msg || msg.status === "BOUNCED") return;
  await db.$transaction(async (tx) => {
    await tx.emailMessage.update({ where: { id: msg.id }, data: { status: "BOUNCED", bounceType } });
    await audit(tx, { actorId: null, action: "seat.invite_bounced", entity: "member", entityId: msg.memberId, after: { bounceType } });
  });
}
