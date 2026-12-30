import "server-only";
import { createPublicKey, createVerify, type JsonWebKey } from "node:crypto";

// DC-372: the iPhone app asks Apple itself and sends us Apple's signed identity token. No Apple secret is needed: we check the
// signature against Apple's published keys. Addresses from https://appleid.apple.com/.well-known/openid-configuration.
const ISSUER = "https://appleid.apple.com";
const KEYS_URL = "https://appleid.apple.com/auth/keys";
export const APPLE_BUNDLE_ID = "com.descienceosclub.one";
const SKEW_S = 60;

type Jwk = JsonWebKey & { kid?: string };
let cache: { keys: Jwk[]; at: number } | null = null;
export const resetAppleKeys = () => void (cache = null);

async function appleKey(kid: string): Promise<Jwk | null> {
  const fresh = cache && Date.now() - cache.at < 3_600_000 ? cache.keys.find((k) => k.kid === kid) : undefined;
  if (fresh) return fresh;
  if (cache && Date.now() - cache.at < 60_000) return null; // an unknown key id cannot make us call Apple over and over
  const res = await fetch(KEYS_URL);
  if (!res.ok) return null;
  const body = (await res.json()) as { keys?: Jwk[] };
  cache = { keys: body.keys ?? [], at: Date.now() };
  return cache.keys.find((k) => k.kid === kid) ?? null;
}

const part = (s: string) => JSON.parse(Buffer.from(s, "base64url").toString("utf8")) as Record<string, unknown>;

/**
 * `nonce` is the app's PKCE challenge: Apple signs it into the token, so a copied token is useless without the matching verifier.
 * Returns null for anything that does not check out.
 */
export async function verifyAppleToken(token: string, nonce: string, now = new Date()): Promise<{ sub: string; email: string | null; emailVerified: boolean } | null> {
  try {
    const [h, p, sig, extra] = token.split(".");
    if (!h || !p || !sig || extra !== undefined) return null;
    const header = part(h);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
    const jwk = await appleKey(header.kid);
    if (!jwk || !createVerify("RSA-SHA256").update(`${h}.${p}`).verify(createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(sig, "base64url"))) return null;
    const c = part(p);
    const nowS = Math.floor(now.getTime() / 1000);
    if (c.iss !== ISSUER || c.aud !== APPLE_BUNDLE_ID || c.nonce !== nonce || typeof c.sub !== "string" || !c.sub || typeof c.exp !== "number" || c.exp < nowS - SKEW_S) return null;
    return { sub: c.sub, email: typeof c.email === "string" ? c.email : null, emailVerified: c.email_verified === true || c.email_verified === "true" };
  } catch {
    return null;
  }
}
