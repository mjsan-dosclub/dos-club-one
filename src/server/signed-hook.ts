import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// The OSF site calls One server to server (DC-210, DC-231). Every call is signed with the one shared secret JOINING_WEBHOOK_SECRET,
// already set on both sides (no new secret, owner decision): hex HMAC-SHA256 of the exact raw body, sent in the header that call names.
export const hookSign = (secret: string, rawBody: string) => createHmac("sha256", secret).update(rawBody).digest("hex");

export function hookValid(secret: string, rawBody: string, given: string | null): boolean {
  if (!given) return false;
  const a = Buffer.from(hookSign(secret, rawBody)), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const hookSecret = () => process.env.JOINING_WEBHOOK_SECRET;
