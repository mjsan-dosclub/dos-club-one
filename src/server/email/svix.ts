import { createHmac, timingSafeEqual } from "node:crypto";

// Svix signature scheme, as used by Resend webhooks [doc: docs.svix.com/receiving/verifying-payloads/how-manual]:
// signed content = `${svix-id}.${svix-timestamp}.${raw body}`; key = base64 part of the `whsec_` secret, decoded;
// HMAC-SHA256, base64 encoded; `svix-signature` is a space-separated list of `v1,<signature>` entries.
// The docs give no tolerance number; 5 minutes is provisional (DECISIONS OQ-15).
export const SVIX_TOLERANCE_SECONDS = 5 * 60;

export type SvixInput = { id: string; timestamp: string; signature: string; body: string; secret: string; nowSeconds?: number; toleranceSeconds?: number };

export function verifySvixSignature(i: SvixInput): boolean {
  if (!i.id || !i.timestamp || !i.signature || !i.secret) return false;
  const ts = Number(i.timestamp);
  if (!Number.isInteger(ts)) return false;
  const now = i.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - ts) > (i.toleranceSeconds ?? SVIX_TOLERANCE_SECONDS)) return false;
  if (!i.secret.startsWith("whsec_")) return false;
  const key = Buffer.from(i.secret.slice("whsec_".length), "base64");
  if (key.length === 0) return false;
  const expected = createHmac("sha256", key).update(`${i.id}.${i.timestamp}.${i.body}`).digest();
  for (const entry of i.signature.split(" ")) {
    const comma = entry.indexOf(",");
    if (comma < 0 || entry.slice(0, comma) !== "v1") continue; // other versions are ignored
    const got = Buffer.from(entry.slice(comma + 1), "base64");
    if (got.length === expected.length && timingSafeEqual(got, expected)) return true; // constant-time compare, as the docs advise
  }
  return false;
}
