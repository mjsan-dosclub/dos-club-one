import { db } from "@/lib/db";
import { todayInIndia } from "@/lib/chapter";
import { LIMITS, TRAVEL } from "@/lib/validation/zing";
import { myConnections, teamMatches } from "@/server/team";
import { HttpError } from "@/server/http";
import { activeInterests, ahaPicks, getZing, GROUPS, saveZing, savedHackathons, type HackCard } from "@/server/zing";

// Boards M19 (Zing profile), M21 (Find your team), M22 (Requests) and M23 (Saved and alerts) for the phone. Read only (DC-304): sending, accepting, blocking, saving and editing stay on the website, which holds the one set of rules.
const origin = () => (process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
const webUrl = () => `${origin()}/zing`;
const slim = (c: HackCard) => {
  const { bannerUrl, reasons, ...rest } = c;
  void bannerUrl;
  void reasons;
  return rest;
};

/** Board M21. The same event choice and the same masked picks as the web team page; the blind token is never sent (only the website can ask). */
export async function mobileTeam(memberId: string, h?: string | null) {
  const [saved, picks] = await Promise.all([savedHackathons(memberId), ahaPicks(memberId, 6)]);
  const options = [...new Map([...saved, ...picks].map((c) => [c.id, c])).values()];
  const today = new Date(`${todayInIndia()}T00:00:00Z`);
  const asked = h && /^[0-9a-f-]{36}$/i.test(h) ? await db.hackathonEvent.findFirst({ where: { id: h, state: "APPROVED", endsOn: { gte: today } } }) : null;
  const chosen = asked ?? (options[0] ? await db.hackathonEvent.findFirst({ where: { id: options[0].id } }) : null);
  if (!chosen) return { webUrl: webUrl(), event: null, others: [], off: false, total: 0, picks: [] };
  const m = await teamMatches(memberId, chosen.id);
  return {
    webUrl: webUrl(),
    event: { id: chosen.id, title: chosen.title, startsOn: chosen.startsOn.toISOString().slice(0, 10), endsOn: chosen.endsOn.toISOString().slice(0, 10), online: chosen.format === "ONLINE" },
    others: options.filter((o) => o.id !== chosen.id).map((o) => ({ id: o.id, title: o.title })),
    off: m.off,
    total: m.total,
    picks: m.picks.map((p) => ({ label: p.label, matched: p.matched, needed: p.needed, canTake: p.canTake, evidence: p.evidence })),
  };
}

/** Board M22. Names, college and links of a connection are sent only for accepted requests, exactly as on the web. */
export async function mobileConnect(memberId: string) {
  const c = await myConnections(memberId);
  const open = c.sent.filter((s) => s.state === "PENDING").length;
  return {
    webUrl: webUrl(),
    limits: { openRequests: LIMITS.openRequests, perDay: LIMITS.perDay, expiryDays: LIMITS.expiryDays },
    limitReached: open >= LIMITS.openRequests,
    openCount: open,
    sent: c.sent.map((s) => ({ id: s.id, label: s.label, hackathon: s.hackathon, pending: s.state === "PENDING" })),
    received: c.received,
    connected: c.connected,
  };
}

const ALERTS = [["alertNewMatch", true], ["alertDeadline", true], ["alertRequests", true], ["alertWeekly", false], ["quietHours", true], ["dailyCap", true]] as const;
const interestsByGroup = (all: { id: string; group: string; name: string }[], on: string[]) =>
  GROUPS.filter(([g]) => g !== "LEVEL").map(([g, label]) => ({ group: g, label, items: all.filter((i) => i.group === g).map((i) => ({ id: i.id, name: i.name, on: on.includes(i.id) })) })).filter((g) => g.items.length > 0);

/** Board M23. The alert switches show what is saved; the phone has no push yet (OQ-318), so they are shown, not changed here. */
export async function mobileSaved(memberId: string) {
  const [saved, all, { zing, interestIds }] = await Promise.all([savedHackathons(memberId), activeInterests(), getZing(memberId)]);
  const z = zing as unknown as Record<string, boolean> | null;
  const today = todayInIndia();
  return {
    webUrl: webUrl(),
    saved: saved.map((c) => ({ ...slim(c), ended: c.endsOn < today })),
    interests: interestsByGroup(all, interestIds),
    alerts: ALERTS.map(([key, def]) => ({ key, on: z ? !!z[key] : def })),
  };
}

/** Board M19. The student's own answers; never anyone else's. */
export async function mobileZingProfile(memberId: string) {
  const [all, { zing, interestIds }] = await Promise.all([activeInterests(), getZing(memberId)]);
  return {
    webUrl: webUrl(),
    interests: GROUPS.map(([g, label]) => ({ group: g, label: g === "LEVEL" ? "How you like to take part" : label, items: all.filter((i) => i.group === g).map((i) => ({ id: i.id, name: i.name, on: interestIds.includes(i.id) })) })).filter((g) => g.items.length > 0),
    skills: zing?.skills ?? "",
    tech: zing?.tech ?? "",
    rolesHave: zing?.rolesHave ?? "",
    rolesLearn: zing?.rolesLearn ?? "",
    contribution: zing?.contribution ?? "",
    city: zing?.city ?? "",
    travel: zing?.travel ?? null,
    travelOptions: Object.entries(TRAVEL).map(([key, label]) => ({ key, label })),
    linkedin: zing?.linkedin ?? "",
    github: zing?.github ?? "",
    discord: zing?.discord ?? "",
    useAnswers: !!zing?.useAnswers,
    showCard: !!zing?.showCard,
  };
}

const FIELDS = ["skills", "tech", "rolesHave", "rolesLearn", "contribution", "city", "travel", "linkedin", "github", "discord"] as const;

/**
 * Save the whole Zing profile from the phone (DC-337): the web's own `saveZing`, so the same rules and messages apply.
 * The two switches keep what is saved when the phone does not send them.
 */
export async function mobileSaveZingProfile(memberId: string, body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Invalid JSON body");
  const b = body as Record<string, unknown>;
  const { zing } = await getZing(memberId);
  const raw: Record<string, unknown> = {
    interestIds: Array.isArray(b.interestIds) ? b.interestIds : [],
    useAnswers: typeof b.useAnswers === "boolean" ? b.useAnswers : !!zing?.useAnswers,
    showCard: typeof b.showCard === "boolean" ? b.showCard : !!zing?.showCard,
  };
  for (const k of FIELDS) raw[k] = typeof b[k] === "string" ? b[k] : undefined;
  await saveZing(memberId, raw);
}
