import "server-only";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { renewalQuote } from "@/lib/renewal";
import { hit } from "./auth/rate-limit";
import { callerOf } from "./osf-check";
import { getRateCard } from "./renewal";

// The three read-only answers the OSF site needs for its Join, Pay and renewal payment pages (DC-199, OQ-186).
// OSF holds no price or tier rule: One decides. Only the OSF server (right X-OSF-Key) may ask; each caller is rate limited.
const MINUTE = 60_000;
const PER_VISITOR = 60;
const GLOBAL = 1200;
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const reply = (status: number, body: unknown, extra: Record<string, string> = {}) => Response.json(body, { status, headers: { ...HEADERS, ...extra } });

/** null when the caller may go on, otherwise the refusal to send. */
async function guard(req: Request, scope: string, now: Date): Promise<Response | null> {
  const who = callerOf(req);
  if (!who.trusted) return reply(401, { error: "Not allowed" });
  if (!(await hit(`osfp-global:${scope}`, GLOBAL, MINUTE, now))) return reply(429, { error: "Too many requests. Try again in a minute." }, { "Retry-After": "60" });
  if (!(await hit(`osfp:${scope}:${who.ip}`, PER_VISITOR, MINUTE, now))) return reply(429, { error: "Too many requests. Try again in a minute." }, { "Retry-After": "60" });
  return null;
}

export async function pricingAnswer(req: Request, now = new Date()): Promise<Response> {
  const refused = await guard(req, "pricing", now);
  if (refused) return refused;
  const [card, s] = await Promise.all([getRateCard(), db.billingSettings.findUniqueOrThrow({ where: { id: 1 } })]);
  return reply(200, { corporate: s.corporatePrice, studying: card.studying, passedUnderOne: card.passedUnderOne, passedOverOne: card.passedOverOne, gatewayPercent: card.gatewayPercent, gatewayEnabled: s.gatewayEnabled });
}

export async function quoteAnswer(req: Request, now = new Date()): Promise<Response> {
  const refused = await guard(req, "quote", now);
  if (refused) return refused;
  const raw = new URL(req.url).searchParams.get("passOutYear") ?? "";
  const today = todayInIndia(now);
  const year = Number(today.slice(0, 4));
  const min = year - 5, max = year + 5; // DC-071, counted on the India date
  const status = new URL(req.url).searchParams.get("status");
  // A passed-out visitor has no earliest year (DC-218); the status check below stops a year to come.
  const bounded = status !== "PASSED_OUT";
  if (!/^\d{4}$/.test(raw) || (bounded && (Number(raw) < min || Number(raw) > max))) return reply(422, { error: `Enter a year between ${min} and ${max}` });
  // The study status the visitor chose must fit the year (DC-213): passed out cannot be a year to come, and a study year cannot be a year gone by. Without a status nothing is checked, as before.
  if (status !== null) {
    if (!["YEAR_1", "YEAR_2", "YEAR_3", "YEAR_4", "PASSED_OUT"].includes(status)) return reply(422, { error: "Choose your year of study" });
    if (status === "PASSED_OUT" && Number(raw) > year) return reply(422, { error: `The year you passed out cannot be later than ${year}` });
    if (status !== "PASSED_OUT" && Number(raw) < year) return reply(422, { error: `Enter a year of passing from ${year}, or choose Passed out` });
  }
  const q = renewalQuote({ passOutYear: Number(raw), today, card: await getRateCard() });
  return reply(200, { tier: q.tier, price: q.price, gatewayCharge: q.gatewayCharge, total: q.total, gatewayPercent: (await getRateCard()).gatewayPercent });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function renewalPayAnswer(req: Request, ref: string, now = new Date()): Promise<Response> {
  const refused = await guard(req, "renewal-pay", now);
  if (refused) return refused;
  if (!UUID.test(ref)) return reply(404, { error: "Not found" });
  const r = await db.membershipRenewal.findUnique({ where: { id: ref.toLowerCase() }, select: { status: true, price: true, gatewayCharge: true, total: true } });
  if (!r) return reply(404, { error: "Not found" });
  const card = await getRateCard();
  return reply(200, { status: r.status, price: Number(r.price), gatewayCharge: Number(r.gatewayCharge), total: Number(r.total), gatewayPercent: card.gatewayPercent });
}
