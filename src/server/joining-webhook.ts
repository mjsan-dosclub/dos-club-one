import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { joiningSchema } from "@/lib/validation/joining";
import { HttpError } from "./http";
import { registerJoining, type JoiningDeps } from "./joining";

// The Open Source Friday site tells One an individual's joining payment succeeded (DC-210, DC-211): POST the body of docs/OSF_JOINING_BRIEF.md,
// signed with JOINING_WEBHOOK_SECRET (hex HMAC-SHA256 of the raw body in `x-joining-signature`). No cookie, no origin check: the signature is the authentication.
export const joiningSign = (secret: string, rawBody: string) => createHmac("sha256", secret).update(rawBody).digest("hex");

function validSignature(secret: string, rawBody: string, given: string | null) {
  if (!given) return false;
  const a = Buffer.from(joiningSign(secret, rawBody)), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function handleJoiningHook(i: { rawBody: string; signature: string | null; secret: string | undefined }, deps: JoiningDeps = {}): Promise<{ status: number; body: { ok: boolean; error?: string } }> {
  if (!i.secret) return { status: 503, body: { ok: false, error: "Joining reports are not set up." } };
  if (!validSignature(i.secret, i.rawBody, i.signature)) return { status: 401, body: { ok: false, error: "Bad signature." } };
  let json: unknown;
  try { json = JSON.parse(i.rawBody); } catch { return { status: 400, body: { ok: false, error: "Not JSON." } }; }
  const v = joiningSchema.safeParse(json);
  if (!v.success) return { status: 400, body: { ok: false, error: "Invalid report." } };
  try {
    await registerJoining(v.data, deps);
    return { status: 200, body: { ok: true } };
  } catch (e) {
    if (e instanceof HttpError) return { status: e.status, body: { ok: false, error: e.publicMessage } };
    throw e;
  }
}
