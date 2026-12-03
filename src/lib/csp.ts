import { OSF_API_ORIGIN } from "./speaker-photo";

// Content Security Policy for every page. Pictures may also come from our own Supabase storage host (DC-041) and the OSF server, which holds the older speaker pictures (DC-089), and nowhere else.
function storageOrigin(): string | null {
  try {
    const u = new URL(process.env.SUPABASE_URL ?? "");
    return u.protocol === "https:" ? u.origin : null;
  } catch {
    return null;
  }
}

export function buildCsp(nonce: string | null) {
  const isDev = process.env.NODE_ENV === "development";
  const https = (process.env.APP_ORIGIN ?? "").startsWith("https://");
  return [
    "default-src 'self'",
    nonce ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}` : "script-src 'self'",
    // style attributes (React style={}) need 'unsafe-inline'; scripts stay nonce-locked.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data:${storageOrigin() ? ` ${storageOrigin()}` : ""} ${OSF_API_ORIGIN}`,
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "worker-src 'self'", // the push service worker (DC-076); script-src alone would block it under strict-dynamic
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
