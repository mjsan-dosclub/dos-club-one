import { ipLimit } from "@/server/mobile/limits";
import { clientIp } from "@/server/http";
import { exchangeHandoff } from "@/server/mobile/token";

/** The app swaps the handoff code and its PKCE verifier for a phone session. */
export async function POST(req: Request) {
  const slow = await ipLimit(req, "auth-token", 120, 60000);
  if (slow) return slow;
  const body = (await req.json().catch(() => null)) as { code?: unknown; verifier?: unknown } | null;
  if (!body || typeof body.code !== "string" || typeof body.verifier !== "string") return Response.json({ error: "invalid_request" }, { status: 400 });
  const r = await exchangeHandoff(body.code, body.verifier, { ip: clientIp(req), userAgent: req.headers.get("user-agent") });
  if (!r) return Response.json({ error: "invalid_grant" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return Response.json({ token: r.token, expiresAt: r.expiresAt.toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
