import { mobileHome } from "@/server/mobile/home";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Board M08 (Home) for the signed-in phone. Same access checks as /me: a 401 here means the app should ask /me why. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return Response.json(await mobileHome(me.memberId), { headers: { "Cache-Control": "no-store" } });
}
