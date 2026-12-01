import "server-only";
import { cookies, headers } from "next/headers";
import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { handleProviderCallback, SIGN_IN_PATHS, type CallbackInput } from "./callback";
import { MEMBER_SESSION_COOKIE, MEMBER_SESSION_MS } from "./session";

export const INVITE_COOKIE = "dos_invite";
export const memberCookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" };

/**
 * Auth.js does only the provider handshake. Returning a string from the `signIn` callback redirects before Auth.js
 * creates any session of its own [read: @auth/core lib/actions/callback/index.js handleAuthorized], so the only
 * session that ever exists is our own `one.member_sessions` row (single active session, 60-second deactivation).
 * Provider IDs and secrets come from AUTH_GOOGLE_*, AUTH_GITHUB_*, AUTH_MICROSOFT_ENTRA_ID_* and AUTH_SECRET (owner enters them).
 */
export const { handlers, signIn } = NextAuth({
  basePath: "/api/student-auth",
  providers: [Google, GitHub, MicrosoftEntraID],
  session: { strategy: "jwt" },
  pages: { signIn: SIGN_IN_PATHS.home, error: SIGN_IN_PATHS.home },
  callbacks: {
    async signIn({ account, profile }) {
      if (!account || !profile) return SIGN_IN_PATHS.blocked;
      const jar = await cookies();
      const inviteToken = jar.get(INVITE_COOKIE)?.value ?? null;
      jar.delete(INVITE_COOKIE);
      const h = await headers();
      const ctx = { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null, userAgent: h.get("user-agent") };

      let input: CallbackInput;
      if (account.provider === "google") input = { provider: "google", raw: profile as never, inviteToken };
      else if (account.provider === "microsoft-entra-id") input = { provider: "microsoft", raw: profile as never, inviteToken };
      else if (account.provider === "github") input = { provider: "github", raw: { id: (profile as { id: number | string }).id }, accessToken: account.access_token, inviteToken };
      else return SIGN_IN_PATHS.blocked;

      const r = await handleProviderCallback(input, undefined, ctx);
      if (r.sessionToken) jar.set(MEMBER_SESSION_COOKIE, r.sessionToken, { ...memberCookieOptions, maxAge: Math.floor(MEMBER_SESSION_MS / 1000) });
      return r.redirect;
    },
  },
});
