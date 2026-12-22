import "server-only";
import { withBanners } from "./stored-pictures";
import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { FORMATS, REG_STATUSES } from "@/lib/validation/hackathon";
import { zingSchema, type ZingInput } from "@/lib/validation/zing";
import { HttpError } from "./http";
import { parseOrThrow } from "./validate";

// Student Hackathons: zing profile, Aha picks, saved hackathons and alert switches (canvas 69, 70, 71, 74; DC-098 to DC-110).
export { GROUPS, type InterestRow } from "./zing-lists";
import type { InterestRow } from "./zing-lists";

export async function activeInterests(): Promise<InterestRow[]> {
  return db.interest.findMany({ where: { active: true }, orderBy: [{ group: "asc" }, { createdAt: "asc" }, { name: "asc" }], select: { id: true, group: true, name: true } });
}

export async function getZing(memberId: string) {
  const [z, picks] = await Promise.all([db.memberZing.findUnique({ where: { memberId } }), db.memberInterest.findMany({ where: { memberId }, select: { interestId: true } })]);
  return { zing: z, interestIds: picks.map((p) => p.interestId) };
}

export const matchingReady = (z: { showCard: boolean; useAnswers: boolean; linkedin: string | null; github: string | null; discord: string | null; removedAt: Date | null } | null) =>
  !!z && z.showCard && z.useAnswers && !z.removedAt && !!z.linkedin && !!z.github && !!z.discord;

export async function saveZing(memberId: string, raw: unknown) {
  const v: ZingInput = parseOrThrow(zingSchema, raw);
  const ids = [...new Set(v.interestIds)];
  if (ids.length && (await db.interest.count({ where: { id: { in: ids }, active: true } })) !== ids.length) throw new HttpError(422, "Pick interests from the lists.");
  const data = { skills: v.skills ?? null, tech: v.tech ?? null, rolesHave: v.rolesHave ?? null, rolesLearn: v.rolesLearn ?? null, contribution: v.contribution ?? null, city: v.city ?? null, travel: v.travel ?? null, linkedin: v.linkedin ?? null, github: v.github ?? null, discord: v.discord ?? null, useAnswers: v.useAnswers, showCard: v.showCard };
  await db.$transaction(async (tx) => {
    await tx.memberZing.upsert({ where: { memberId }, create: { memberId, ...data }, update: data });
    // Keep any picks that are now hidden (a hidden interest stays with people who already follow it), replace the rest.
    const keep = await tx.memberInterest.findMany({ where: { memberId, interest: { active: false } }, select: { interestId: true } });
    await tx.memberInterest.deleteMany({ where: { memberId } });
    const all = [...new Set([...ids, ...keep.map((k) => k.interestId)])];
    if (all.length) await tx.memberInterest.createMany({ data: all.map((interestId) => ({ memberId, interestId })) });
  });
}

const ALERTS = ["alertNewMatch", "alertDeadline", "alertRequests", "alertWeekly", "quietHours", "dailyCap"] as const;
export type AlertKey = (typeof ALERTS)[number];
export async function setAlert(memberId: string, key: string, on: boolean) {
  if (!ALERTS.includes(key as AlertKey)) throw new HttpError(422, "Unknown alert.");
  await db.memberZing.upsert({ where: { memberId }, create: { memberId, [key]: on }, update: { [key]: on } });
}
/** Follow or unfollow one interest from Saved and alerts (the same list the zing profile edits). */
export async function setFollow(memberId: string, interestId: string, on: boolean) {
  if (!(await db.interest.findFirst({ where: { id: interestId, active: true }, select: { id: true } }))) throw new HttpError(422, "Pick interests from the lists.");
  if (on) await db.memberInterest.upsert({ where: { memberId_interestId: { memberId, interestId } }, create: { memberId, interestId }, update: {} });
  else await db.memberInterest.deleteMany({ where: { memberId, interestId } });
}

export type HackCard = { id: string; title: string; organizer: string; bannerUrl: string | null; format: string; formatLabel: string; regStatus: string; regLabel: string; startsOn: string; endsOn: string; regDeadline: string | null; city: string | null; beginner: boolean; saved: boolean; reasons: string[] };
const day = (d: Date) => d.toISOString().slice(0, 10);
const has = (hay: string, needle: string) => hay.includes(needle.toLowerCase());

/** Aha picks: approved, not-yet-ended hackathons ranked by the student's interests and travel. Every card carries at least one reason; a hackathon with no reason is not shown. */
export async function ahaPicks(memberId: string, limit = 6): Promise<HackCard[]> {
  const { zing, interestIds } = await getZing(memberId);
  if (!interestIds.length) return [];
  const [mine, events, saves] = await Promise.all([
    db.interest.findMany({ where: { id: { in: interestIds } }, select: { group: true, name: true } }),
    db.hackathonEvent.findMany({ where: { state: "APPROVED", endsOn: { gte: new Date(`${todayInIndia()}T00:00:00Z`) } }, orderBy: { startsOn: "asc" }, take: 300 }),
    db.hackathonSave.findMany({ where: { memberId }, select: { hackathonId: true } }),
  ]);
  const saved = new Set(saves.map((s) => s.hackathonId));
  const topics = mine.filter((i) => i.group === "THEME" || i.group === "TECH");
  const formats = mine.filter((i) => i.group === "FORMAT").map((i) => i.name.toLowerCase());
  const wantsBeginner = mine.some((i) => i.group === "LEVEL");
  const out: (HackCard & { score: number })[] = [];
  for (const e of await withBanners(events)) {
    const text = `${e.title} ${e.description ?? ""}`.toLowerCase();
    const reasons: string[] = [];
    let score = 0;
    for (const t of topics) if (has(text, t.name)) { reasons.push(`${t.group === "THEME" ? "Built around" : "Uses"} ${t.name.toLowerCase()}, one of your interests`); score += 3; }
    const beginner = has(text, "beginner");
    if (beginner && wantsBeginner) { reasons.push("Beginner-friendly, and you asked for that"); score += 2; }
    if (reasons.length === 0) continue; // a card must say why
    const label = FORMATS[e.format as keyof typeof FORMATS];
    if (formats.includes(label.toLowerCase())) { reasons.push(`${label}, the way you like to take part`); score += 1; }
    if (e.format === "IN_PERSON" && zing?.travel === "REMOTE") continue;
    if (e.format !== "ONLINE" && zing?.travel === "NEAR" && zing.city && e.city && has(e.city.toLowerCase(), zing.city.toLowerCase()) ) { reasons.push(`In your travel range: ${e.city}`); score += 1; }
    else if (e.format !== "ONLINE" && zing?.travel === "NEAR" && e.format === "IN_PERSON") continue;
    out.push({ ...toCard(e, saved.has(e.id)), beginner, reasons, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit).map((c) => ({ id: c.id, title: c.title, organizer: c.organizer, bannerUrl: bannerSrc(c.id, c.bannerUrl), format: c.format, formatLabel: c.formatLabel, regStatus: c.regStatus, regLabel: c.regLabel, startsOn: c.startsOn, endsOn: c.endsOn, regDeadline: c.regDeadline, city: c.city, beginner: c.beginner, saved: c.saved, reasons: c.reasons }));
}

function toCard(e: { id: string; title: string; organizer: string; bannerUrl: string | null; format: string; regStatus: string; startsOn: Date; endsOn: Date; regDeadline: Date | null; city: string | null; description: string | null }, saved: boolean): HackCard {
  return { id: e.id, title: e.title, organizer: e.organizer, bannerUrl: bannerSrc(e.id, e.bannerUrl), format: e.format, formatLabel: FORMATS[e.format as keyof typeof FORMATS] ?? e.format, regStatus: e.regStatus, regLabel: REG_STATUSES[e.regStatus as keyof typeof REG_STATUSES] ?? e.regStatus, startsOn: day(e.startsOn), endsOn: day(e.endsOn), regDeadline: e.regDeadline ? day(e.regDeadline) : null, city: e.city, beginner: has(`${e.title} ${e.description ?? ""}`.toLowerCase(), "beginner"), saved, reasons: [] };
}

/** One approved hackathon for the plan page (board 71): why it fits this student, and whether it is saved. Hidden or unreviewed events are "not found". */
export async function hackathonPlan(memberId: string, id: string) {
  const e = await db.hackathonEvent.findFirst({ where: { id, state: "APPROVED" }, include: { rewards: true } });
  if (!e) return null;
  const picks = await ahaPicks(memberId, 300);
  const saved = !!(await db.hackathonSave.findUnique({ where: { memberId_hackathonId: { memberId, hackathonId: id } } }));
  const [banner] = await withBanners([e]);
  return { event: e, card: { ...toCard(banner!, saved), reasons: picks.find((p) => p.id === id)?.reasons ?? [] }, ended: e.regStatus === "ENDED" || e.regStatus === "CLOSED" };
}

export async function toggleSave(memberId: string, hackathonId: string, on: boolean) {
  if (!(await db.hackathonEvent.findFirst({ where: { id: hackathonId, state: "APPROVED" }, select: { id: true } }))) throw new HttpError(404, "This hackathon is no longer listed.");
  if (on) await db.hackathonSave.upsert({ where: { memberId_hackathonId: { memberId, hackathonId } }, create: { memberId, hackathonId }, update: {} });
  else await db.hackathonSave.deleteMany({ where: { memberId, hackathonId } });
}

export async function savedHackathons(memberId: string): Promise<HackCard[]> {
  const rows = await db.hackathonSave.findMany({ where: { memberId, hackathon: { state: "APPROVED" } }, orderBy: { createdAt: "desc" }, include: { hackathon: true } });
  return (await withBanners(rows.map((r) => r.hackathon))).map((h) => toCard(h, true));
}

/** A banner uploaded in One is a base64 picture in the row; lists point at the banner route instead of carrying it (DC-116). */
function bannerSrc(id: string, v: string | null): string | null {
  return v && /^data:image\//i.test(v) ? `/api/hackathons/${id}/banner` : null; // a link to another site is never shown to students (their server, their rules)
}
