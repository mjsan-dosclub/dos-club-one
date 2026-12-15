import { ipLimit } from "@/server/mobile/limits";
import { requestStartReminderForMember } from "@/server/chapter-reminder";
import { memberIdForToken } from "@/server/identity/session";
import { redeemHandoffCode } from "@/server/mobile/handoff";
import { REMINDER_PURPOSE } from "@/server/mobile/outcome";
import { bearerToken } from "@/server/mobile/token";

/** "Remind me by email" on the Chapter-not-active card. Works with the one-purpose code from the sign-in link (plus the PKCE verifier) or with the phone's saved session. Always answers the same way, so it says nothing about who exists. */
export async function POST(req: Request) {
  const slow = await ipLimit(req, "reminder", 30, 600000);
  if (slow) return slow;
  const body = (await req.json().catch(() => null)) as { code?: unknown; verifier?: unknown } | null;
  const bearer = bearerToken(req);
  const memberId = bearer ? await memberIdForToken(bearer) : body && typeof body.code === "string" && typeof body.verifier === "string" ? redeemHandoffCode(body.code, body.verifier, new Date(), REMINDER_PURPOSE) : null;
  if (!memberId) return Response.json({ error: "invalid_request" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  await requestStartReminderForMember(memberId);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
