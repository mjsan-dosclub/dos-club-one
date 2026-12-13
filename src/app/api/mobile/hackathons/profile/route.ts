import { errorResponse } from "@/server/http";
import { mobileZingProfile } from "@/server/mobile/zing-tabs";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Board M19 (Zing profile) for the signed-in phone. Read only. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json(await mobileZingProfile(me.memberId), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
