import { createVerify } from "node:crypto";

// Amazon SNS message signature check [doc: docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html].
// The signed text is each listed field as "Name\nValue\n", in this fixed order. SignatureVersion 1 is SHA1, 2 is SHA256.
// The signing certificate must come from an https sns.<region>.amazonaws.com address, never from whatever the message names.
export type SnsMessage = { Type?: string; MessageId?: string; Token?: string; TopicArn?: string; Subject?: string; Message?: string; SubscribeURL?: string; Timestamp?: string; SignatureVersion?: string; Signature?: string; SigningCertURL?: string };

const NOTIFICATION_FIELDS = ["Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"] as const;
const CONFIRM_FIELDS = ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"] as const;

export const isSnsHost = (url: string): boolean => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/.test(u.hostname) && !u.username && !u.password;
  } catch {
    return false;
  }
};

export function snsStringToSign(m: SnsMessage): string | null {
  const fields = m.Type === "Notification" ? NOTIFICATION_FIELDS : m.Type === "SubscriptionConfirmation" || m.Type === "UnsubscribeConfirmation" ? CONFIRM_FIELDS : null;
  if (!fields) return null;
  let out = "";
  for (const f of fields) {
    const v = m[f];
    if (v === undefined) {
      if (f === "Subject") continue; // the only optional field
      return null;
    }
    out += `${f}\n${v}\n`;
  }
  return out;
}

/** certificate: the PEM text fetched from SigningCertURL (a public key PEM works the same way). */
export function verifySnsSignature(m: SnsMessage, certificate: string): boolean {
  const text = snsStringToSign(m);
  if (!text || !m.Signature || (m.SignatureVersion !== "1" && m.SignatureVersion !== "2")) return false;
  try {
    const v = createVerify(m.SignatureVersion === "2" ? "RSA-SHA256" : "RSA-SHA1");
    v.update(text, "utf8");
    return v.verify(certificate, m.Signature, "base64");
  } catch {
    return false;
  }
}
