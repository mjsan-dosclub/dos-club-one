import { buildCsp } from "@/lib/csp";
import { NextResponse, type NextRequest } from "next/server";

// Proxy (Next 16's renamed middleware; see node_modules/next/dist/docs/.../proxy.md).
// 1) Security headers + nonce CSP on every page (SEC-07).
// 2) Cheap redirect to /login when there's no session cookie. Real authorisation is
//    always repeated on the server (requirePageAdmin / withAuth). This is only UX.

const PUBLIC_PATHS = ["/login", "/login/totp", "/login/recovery", "/enrol-2fa", "/how-it-works", "/delete-account", "/privacy", "/sign-in", "/sign-in/pending", "/sign-in/blocked", "/sign-in/first-time", "/sign-in/other-device", "/ops/sign-in", "/college/sign-in"];
const PUBLIC_PREFIXES = ["/unsubscribe", "/invite/", "/verify/", "/speaker-certificate/"];
// Phase 2 student pages that work before sign-in (PH2-5).
// One's student area (DC-053): needs the student session cookie; the page re-checks everything on the server.
// The Skills pages under /student use the same One sign-in (DC-072); the old student password pages are no longer a way in.
const MEMBER_AREA = ["/home", "/sessions", "/certificates", "/student", "/notifications", "/community", "/zing", "/passport", "/renew", "/billing", "/progress"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/api")) {
    if (MEMBER_AREA.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      if (!request.cookies.has("dos_member_session")) return withSecurityHeaders(NextResponse.redirect(new URL("/sign-in", request.url)), null);
    } else if (pathname === "/" && !request.cookies.has("dos_session")) {
      // The bare domain is the student door (owner, 3 Dec 2026). Admins use /ops/sign-in or /college/sign-in directly.
      return withSecurityHeaders(NextResponse.redirect(new URL(request.cookies.has("dos_member_session") ? "/home" : "/sign-in", request.url)), null);
    } else if (!PUBLIC_PATHS.includes(pathname) && !PUBLIC_PREFIXES.some((p) => pathname.startsWith(p)) && !request.cookies.has("dos_session")) {
      return withSecurityHeaders(NextResponse.redirect(new URL("/login", request.url)), null);
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js reads the nonce from the request's CSP header and applies it to its own scripts.
  requestHeaders.set("Content-Security-Policy", buildCsp(nonce));
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  return withSecurityHeaders(res, nonce);
}

function withSecurityHeaders(res: NextResponse, nonce: string | null) {
  const https = (process.env.APP_ORIGIN ?? "").startsWith("https://");
  const csp = buildCsp(nonce);
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (https) res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  return res;
}

export const config = {
  matcher: [
    {
      // Static files in public/ (brand/, help/ screenshots, the push service worker sw.js) need no session or CSP nonce.
      source: "/((?!_next/static|_next/image|favicon.ico|sw.js|brand/|help/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
