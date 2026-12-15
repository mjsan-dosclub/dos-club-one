import "server-only";
import { hit } from "@/server/auth/rate-limit";
import { clientIp } from "@/server/http";

/** Limits for the phone's API (security review, DC-343). Generous on purpose: a whole class on one college network must be able to sign in at once. */
export const MEMBER_READS = { limit: 300, windowMs: 60_000 } as const; // per member, GET
export const MEMBER_WRITES = { limit: 60, windowMs: 60_000 } as const; // per member, anything that changes data

const tooMany = () =>
  Response.json({ error: "too_many_requests" }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });

/** Null when the signed-in member may go on, else the 429 answer to return. Reads and writes are counted apart. */
export async function memberLimit(memberId: string, req: Request, now = new Date()): Promise<Response | null> {
  const write = req.method !== "GET" && req.method !== "HEAD";
  const cfg = write ? MEMBER_WRITES : MEMBER_READS;
  return (await hit(`mobile:${write ? "w" : "r"}:${memberId}`, cfg.limit, cfg.windowMs, now)) ? null : tooMany();
}

/** Null when this address may go on, else the 429 answer. For the public routes (sign-in steps, invite lookup, signed file links). */
export async function ipLimit(req: Request, name: string, limit: number, windowMs: number, now = new Date()): Promise<Response | null> {
  return (await hit(`mobile:ip:${name}:${clientIp(req)}`, limit, windowMs, now)) ? null : tooMany();
}
