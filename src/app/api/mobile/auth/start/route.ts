import { cookies } from "next/headers";
import { INVITE_COOKIE, memberCookieOptions, signIn } from "@/server/identity/auth";
import { validChallenge } from "@/server/mobile/handoff";
import { encodeFlow, MOBILE_FLOW_COOKIE, MOBILE_FLOW_MS, MOBILE_PROVIDERS, validState, type MobileProvider } from "@/server/mobile/flow";

/** DC-265: the app opens this in the system browser. Remembers the PKCE challenge and then starts the normal provider sign-in. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const provider = q.get("provider") ?? "";
  const challenge = q.get("challenge");
  const state = q.get("state");
  const invite = q.get("invite") ?? "";
  if (!Object.hasOwn(MOBILE_PROVIDERS, provider) || !validChallenge(challenge) || !validState(state) || invite.length > 200) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }
  const jar = await cookies();
  jar.set(MOBILE_FLOW_COOKIE, encodeFlow(challenge, state), { ...memberCookieOptions, maxAge: Math.floor(MOBILE_FLOW_MS / 1000) });
  if (invite) jar.set(INVITE_COOKIE, invite, { ...memberCookieOptions, maxAge: 15 * 60 });
  await signIn(MOBILE_PROVIDERS[provider as MobileProvider], { redirectTo: "/api/mobile/auth/return?status=error" });
}
