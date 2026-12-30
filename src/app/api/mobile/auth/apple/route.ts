import { appleSignInSchema } from "@/lib/validation/apple-sign-in";
import { clientIp } from "@/server/http";
import { verifyAppleToken } from "@/server/identity/apple";
import { handleProviderCallback } from "@/server/identity/callback";
import { ipLimit } from "@/server/mobile/limits";
import { mobileOutcome } from "@/server/mobile/outcome";

const NO_STORE = { "Cache-Control": "no-store" };

/** DC-372: Sign in with Apple from the iPhone app. Same rules and same answer as the other providers, without a browser. */
export async function POST(req: Request) {
  const slow = await ipLimit(req, "auth-apple", 120, 60000);
  if (slow) return slow;
  const body = appleSignInSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid_request" }, { status: 400, headers: NO_STORE });
  const { identityToken, challenge, invite } = body.data;
  const claims = await verifyAppleToken(identityToken, challenge);
  if (!claims) return Response.json({ error: "invalid_grant" }, { status: 401, headers: NO_STORE });
  const r = await handleProviderCallback({ provider: "apple", raw: claims, inviteToken: invite ?? null }, undefined, { kind: "PHONE", ip: clientIp(req), userAgent: req.headers.get("user-agent") });
  return Response.json(await mobileOutcome(r, challenge), { headers: NO_STORE });
}
