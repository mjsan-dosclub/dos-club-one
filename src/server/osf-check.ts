import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { clientIp } from "./http";
import { hit, isLocked, recordFailure } from "./auth/rate-limit";

// The two public checks that the OSF site reads from One (DC-127). One shared guard so both behave the same.
// A caller that sends the right X-OSF-Key is the OSF server: the visitor address it forwards is the one counted.
// Anyone else is counted on their own address and X-Visitor-IP is ignored, so it cannot be used to dodge the limit.

const PER_VISITOR = 30; // lookups a minute
const GLOBAL = 600; // lookups a minute per endpoint, whoever asks
const MINUTE = 60_000;
const ORIGIN = "https://osf.descienceosclub.com";
const BASE_HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": ORIGIN, Vary: "Origin" };

const digest = (s: string) => createHash("sha256").update(s).digest();

export type Caller = { ip: string; trusted: boolean };
export function callerOf(req: Request): Caller {
  const secret = process.env.OSF_CHECK_KEY ?? "";
  const sent = req.headers.get("x-osf-key") ?? "";
  const trusted = secret.length >= 32 && sent.length > 0 && timingSafeEqual(digest(secret), digest(sent));
  const visitor = (req.headers.get("x-visitor-ip") ?? "").trim();
  return { trusted, ip: trusted && isIP(visitor) !== 0 ? visitor : clientIp(req) };
}

const reply = (status: number, body: unknown, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { ...BASE_HEADERS, ...extra } });
const limited = () => reply(429, { error: "Too many lookups. Try again in a minute." }, { "Retry-After": "60" });
const notFound = () => reply(404, { error: "Not found" });

/**
 * The whole public check. Order keeps it cheap: a badly shaped ID is answered with no database use at all;
 * then the 15-minute miss block, the endpoint ceiling and the per-visitor limit; only then the lookup.
 */
export async function osfCheck<T>(req: Request, id: string, o: { scope: string; valid: (id: string) => boolean; lookup: (id: string) => Promise<T | null>; shape: (found: T) => unknown }, now = new Date()): Promise<Response> {
  const key = id.trim().toUpperCase();
  if (!o.valid(key)) return notFound();
  const who = callerOf(req);
  const missKey = `chk-miss:${o.scope}:${who.ip}`;
  if (who.trusted && (await isLocked(missKey, now))) return limited();
  if (!(await hit(`chk-global:${o.scope}`, GLOBAL, MINUTE, now))) return limited();
  if (!(await hit(`chk:${o.scope}:${who.trusted ? "v" : "d"}:${who.ip}`, PER_VISITOR, MINUTE, now))) return limited();
  const found = await o.lookup(key);
  if (!found) {
    // Misses are only blocked per visitor for the OSF server (a direct caller could be several people behind one address).
    if (who.trusted) await recordFailure(missKey, now);
    return notFound();
  }
  return reply(200, o.shape(found));
}
