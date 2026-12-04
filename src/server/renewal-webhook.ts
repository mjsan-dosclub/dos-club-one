import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { reportRenewal } from "./renewal";
import { HttpError } from "./http";

// The Open Source Friday site tells One the result of a renewal payment (DC-193, OQ-176): POST { ref, result, paymentRef } signed with RENEWAL_WEBHOOK_SECRET.
// The signature is the hex HMAC-SHA256 of the raw body, sent in the `x-renewal-signature` header. No cookie, no origin check: the signature is the authentication.

export const reportSchema = z.object({
  ref: z.uuid(),
  result: z.enum(["PAID", "NOT_PAID", "CANCELLED"]),
  paymentRef: z.string().trim().min(1).max(100).optional(),
});

export const sign = (secret: string, rawBody: string) => createHmac("sha256", secret).update(rawBody).digest("hex");

function validSignature(secret: string, rawBody: string, given: string | null) {
  if (!given) return false;
  const a = Buffer.from(sign(secret, rawBody)), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function handleRenewalHook(i: { rawBody: string; signature: string | null; secret: string | undefined }): Promise<{ status: number; body: { ok: boolean; error?: string } }> {
  if (!i.secret) return { status: 503, body: { ok: false, error: "Renewal reports are not set up." } };
  if (!validSignature(i.secret, i.rawBody, i.signature)) return { status: 401, body: { ok: false, error: "Bad signature." } };
  let json: unknown;
  try { json = JSON.parse(i.rawBody); } catch { return { status: 400, body: { ok: false, error: "Not JSON." } }; }
  const v = reportSchema.safeParse(json);
  if (!v.success) return { status: 400, body: { ok: false, error: "Invalid report." } };
  try {
    await reportRenewal(v.data.ref, v.data.result, v.data.paymentRef);
    return { status: 200, body: { ok: true } };
  } catch (e) {
    if (e instanceof HttpError) return { status: e.status, body: { ok: false, error: e.publicMessage } };
    throw e;
  }
}
