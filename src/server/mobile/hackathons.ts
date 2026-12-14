import { db } from "@/lib/db";
import { HttpError } from "@/server/http";
import { ahaPicks, getZing, hackathonPlan, toggleSave, type HackCard } from "@/server/zing";

const origin = () => (process.env.APP_ORIGIN ?? "").replace(/\/$/, "");

export type MobileHackCard = Omit<HackCard, "bannerUrl">;
const slim = (c: HackCard): MobileHackCard => {
  const { bannerUrl, ...rest } = c;
  void bannerUrl; // the board has no banner image (OQ-314)
  return rest;
};

/** Boards M18 and M24 (Aha picks) for the phone: the student's interests and the same ranked picks as the web (ahaPicks). Read only; saving, interests, team match and alerts stay on the website (DC-301). */
export async function mobileHackathons(memberId: string) {
  const { interestIds } = await getZing(memberId);
  const [mine, picks] = await Promise.all([
    interestIds.length ? db.interest.findMany({ where: { id: { in: interestIds } }, select: { name: true }, orderBy: { name: "asc" } }) : [],
    ahaPicks(memberId),
  ]);
  return { webUrl: `${origin()}/zing`, interests: mine.map((i) => i.name), picks: picks.map(slim) };
}

/** Board M20 (Hackathon detail). Null when the event is not approved (the web says "no longer listed"). */
export async function mobileHackathon(memberId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const plan = await hackathonPlan(memberId, id);
  if (!plan) return null;
  const { event: e, card: c, ended } = plan;
  const prize = e.prizeKind === "AMOUNT" ? `${e.currency} ${Number(e.prizeValue).toLocaleString("en-IN")} cash prizes` : e.prizeKind === "NONE" ? "No cash prize" : "Cash prize not listed";
  return {
    webUrl: `${origin()}/zing`,
    card: slim({ ...c, bannerUrl: null }),
    officialUrl: e.officialUrl,
    place: [e.city, e.country].filter(Boolean).join(", ") || (c.format === "ONLINE" ? "Online" : "Not listed"),
    prize,
    description: e.description ?? null,
    rewards: e.rewards.map((r) => ({ label: r.label, details: r.details ?? null })),
    ended,
  };
}

/** Save or unsave one hackathon (DC-330): the web's own `toggleSave`, so only an approved hackathon can be saved and a missing one gets the same message. */
export async function mobileSaveHackathon(memberId: string, body: unknown) {
  const b = (body && typeof body === "object" ? body : {}) as { hackathonId?: unknown; on?: unknown };
  if (typeof b.hackathonId !== "string" || !/^[0-9a-f-]{36}$/i.test(b.hackathonId) || typeof b.on !== "boolean") throw new HttpError(404, "This hackathon is no longer listed.");
  await toggleSave(memberId, b.hackathonId, b.on);
}
