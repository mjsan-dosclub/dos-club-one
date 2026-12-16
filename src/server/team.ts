import "server-only";
import { db } from "@/lib/db";
import { LIMITS, REPORT_REASONS, reportSchema } from "@/lib/validation/zing";
import { blindId } from "./auth/crypto";
import { notifyAdmins } from "./admin-notifications";
import { HttpError } from "./http";
import { matchingReady } from "./zing";
import { parseOrThrow } from "./validate";

// Team match and Connect safely (canvas 72, 73; DC-098 to DC-100). The AI-style match is a plain, explainable rule here: nothing is sent to a model.
// No search, no browsing, no member list: a student only ever sees up to three suggestions per hackathon, masked. Never matched on gender, age, photo or marks.
const DAY = 86_400_000;
const STANDARD_ROLES = ["frontend", "backend", "ui/ux", "presenter"];
const tokens = (s: string | null | undefined) => (s ?? "").toLowerCase().split(/[,;\n]/).map((t) => t.trim()).filter(Boolean);
const pretty = (s: string) => s.replace(/(^|\s)\S/g, (c) => c.toUpperCase());

export type Evidence = { skills: string[]; hackathons: { count: number; last: string | null }; clubSessions: number; sharedInterests: string[] };
export type Candidate = { token: string; label: string; matched: number; needed: number; canTake: string[]; evidence: Evidence };

async function expireOld() {
  await db.teamRequest.updateMany({ where: { state: "PENDING", createdAt: { lt: new Date(Date.now() - LIMITS.expiryDays * DAY) } }, data: { state: "EXPIRED", decidedAt: new Date() } });
}

async function blockedWith(memberId: string): Promise<Set<string>> {
  const rows = await db.memberBlock.findMany({ where: { OR: [{ blockerId: memberId }, { blockedId: memberId }] } });
  return new Set(rows.map((r) => (r.blockerId === memberId ? r.blockedId : r.blockerId)));
}

async function evidenceOf(m: { id: string; studentId: string | null }, mineInterests: Set<string>, interestNames: Map<string, string>): Promise<Omit<Evidence, "skills">> {
  const [acc, sessions, theirs] = await Promise.all([
    m.studentId ? db.studentAccomplishment.findMany({ where: { studentId: m.studentId, type: "HACKATHON" }, select: { date: true }, orderBy: { date: "desc" } }) : Promise.resolve([]),
    db.certificate.count({ where: { memberId: m.id, kind: "PARTICIPATION" } }),
    db.memberInterest.findMany({ where: { memberId: m.id }, select: { interestId: true } }),
  ]);
  const last = acc.find((a) => a.date)?.date ?? null;
  return { hackathons: { count: acc.length, last: last ? last.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }) : null }, clubSessions: sessions, sharedInterests: theirs.map((t) => t.interestId).filter((i) => mineInterests.has(i)).map((i) => interestNames.get(i)!).filter(Boolean) };
}

/** Everyone who could be suggested for this hackathon, best first. The page shows three and the count. */
export async function teamMatches(memberId: string, hackathonId: string): Promise<{ off: boolean; total: number; picks: Candidate[] }> {
  await expireOld();
  const me = await db.memberZing.findUnique({ where: { memberId } });
  if (!matchingReady(me)) return { off: true, total: 0, picks: [] };
  const [blocked, asked, mineRows, allInterests] = await Promise.all([
    blockedWith(memberId),
    db.teamRequest.findMany({ where: { hackathonId, OR: [{ fromId: memberId }, { toId: memberId }] }, select: { fromId: true, toId: true } }),
    db.memberInterest.findMany({ where: { memberId }, select: { interestId: true } }),
    db.interest.findMany({ select: { id: true, name: true } }),
  ]);
  const skip = new Set([memberId, ...blocked, ...asked.flatMap((a) => [a.fromId, a.toId])]);
  const mineInterests = new Set(mineRows.map((r) => r.interestId));
  const names = new Map(allInterests.map((i) => [i.id, i.name]));
  const have = new Set([...tokens(me!.rolesHave)]);
  const needed = [...new Set([...tokens(me!.rolesLearn), ...STANDARD_ROLES.filter((r) => !have.has(r))])].slice(0, 4);
  const pool = await db.memberZing.findMany({ where: { showCard: true, useAnswers: true, removedAt: null, linkedin: { not: null }, github: { not: null }, discord: { not: null }, memberId: { notIn: [...skip] }, member: { status: "ACTIVE" } }, include: { member: { select: { id: true, studentId: true } } }, take: 500 });
  const scored: Candidate[] = [];
  for (const z of pool) {
    const theirs = [...tokens(z.rolesHave), ...tokens(z.skills), ...tokens(z.tech)];
    const hit = needed.filter((n) => theirs.some((t) => t.includes(n) || n.includes(t)));
    if (needed.length && hit.length === 0) continue;
    const ev = await evidenceOf(z.member, mineInterests, names);
    scored.push({ token: blindId(memberId, z.memberId, hackathonId), label: "", matched: hit.length, needed: needed.length, canTake: tokens(z.rolesHave).slice(0, 3).map(pretty), evidence: { ...ev, skills: [...tokens(z.skills), ...tokens(z.tech)].slice(0, 4).map(pretty) } });
  }
  scored.sort((a, b) => b.matched - a.matched || b.evidence.hackathons.count - a.evidence.hackathons.count || a.token.localeCompare(b.token));
  scored.forEach((c, i) => (c.label = `Member ${String.fromCharCode(65 + (i % 26))}${Math.floor(i / 26) + 1}`));
  return { off: false, total: scored.length, picks: scored.slice(0, 3) };
}

/** A bell notification for a student (shown on Home and Notifications; the daily push batch sends it). It never names the other student. DC-358. */
async function tellMember(memberId: string, o: { kind: "TEAM_REQUEST" | "TEAM_REPLY"; key: string; title: string; body: string }) {
  const z = await db.memberZing.findUnique({ where: { memberId }, select: { alertRequests: true } });
  // The "Intro requests and replies" switch only controls push: with it off the note stays in the bell and is marked as already pushed.
  const pushedAt = z && z.alertRequests === false ? new Date() : null;
  await db.nudge.upsert({ where: { memberId_key: { memberId, key: o.key } }, create: { memberId, kind: o.kind, key: o.key, title: o.title, body: o.body, href: "/zing/connect", pushedAt }, update: {} });
}

/** Tell the person asked that a request is waiting. Safe to call twice; a failure never blocks the request. */
export async function notifyRequest(requestId: string) {
  const r = await db.teamRequest.findUnique({ where: { id: requestId }, select: { toId: true, hackathon: { select: { title: true } } } });
  if (!r) return;
  await tellMember(r.toId, { kind: "TEAM_REQUEST", key: `team-request:${requestId}`, title: "A teammate request is waiting", body: `Someone matched with you wants to team up for ${r.hackathon.title}. Open Find your team to answer.` });
}

/** Tell the sender their request was answered. */
async function notifyReply(requestId: string, accepted: boolean) {
  const r = await db.teamRequest.findUnique({ where: { id: requestId }, select: { fromId: true, hackathon: { select: { title: true } } } });
  if (!r) return;
  await tellMember(r.fromId, accepted
    ? { kind: "TEAM_REPLY", key: `team-reply:${requestId}`, title: "Your team request was accepted", body: `You can now see their LinkedIn, GitHub and Discord for ${r.hackathon.title}.` }
    : { kind: "TEAM_REPLY", key: `team-reply:${requestId}`, title: "Your team request got a reply", body: "They cannot join this time. Your other matches are still open." });
}

export async function sendRequest(memberId: string, hackathonId: string, token: string) {
  await expireOld();
  const event = await db.hackathonEvent.findFirst({ where: { id: hackathonId, state: "APPROVED" }, select: { id: true } });
  if (!event) throw new HttpError(404, "This hackathon is no longer listed.");
  const open = await db.teamRequest.count({ where: { fromId: memberId, state: "PENDING" } });
  if (open >= LIMITS.openRequests) throw new HttpError(429, `You have ${LIMITS.openRequests} open requests. Wait for a reply or cancel one to send another.`);
  if ((await db.teamRequest.count({ where: { fromId: memberId, createdAt: { gte: new Date(Date.now() - DAY) } } })) >= LIMITS.perDay) throw new HttpError(429, `You can send ${LIMITS.perDay} requests a day. Try again tomorrow.`);
  const m = await teamMatches(memberId, hackathonId);
  if (m.off) throw new HttpError(403, "Turn on team match in your zing profile first.");
  // Only a suggested member can be asked: find the token among every candidate, not just the three on screen.
  const all = await allCandidateIds(memberId, hackathonId);
  const toId = all.find((id) => blindId(memberId, id, hackathonId) === token);
  if (!toId) throw new HttpError(422, "That member is no longer in your matches.");
  const me = await db.memberZing.findUniqueOrThrow({ where: { memberId } });
  const pick = m.picks.find((p) => p.token === token);
  const created = await db.teamRequest.create({ data: { fromId: memberId, toId, hackathonId, role: me.rolesHave, brings: [me.skills, me.tech].filter(Boolean).join(", ") || null, why: pick ? `Matches ${pick.matched} of ${pick.needed} skills your team needs` : null } });
  await notifyRequest(created.id).catch(() => undefined); // a failing notice must never undo the request
}

async function allCandidateIds(memberId: string, hackathonId: string): Promise<string[]> {
  const blocked = await blockedWith(memberId);
  const asked = await db.teamRequest.findMany({ where: { hackathonId, OR: [{ fromId: memberId }, { toId: memberId }] }, select: { fromId: true, toId: true } });
  const skip = new Set([memberId, ...blocked, ...asked.flatMap((a) => [a.fromId, a.toId])]);
  const rows = await db.memberZing.findMany({ where: { showCard: true, useAnswers: true, removedAt: null, linkedin: { not: null }, github: { not: null }, discord: { not: null }, memberId: { notIn: [...skip] }, member: { status: "ACTIVE" } }, select: { memberId: true }, take: 500 });
  return rows.map((r) => r.memberId);
}

export type Connections = {
  received: { id: string; hackathon: string; role: string | null; brings: string | null; took: string }[];
  sent: { id: string; label: string; hackathon: string; state: string }[];
  connected: { id: string; name: string; college: string | null; linkedin: string; github: string; discord: string; hackathon: string }[];
};

export async function myConnections(memberId: string): Promise<Connections> {
  await expireOld();
  const rows = await db.teamRequest.findMany({ where: { OR: [{ fromId: memberId }, { toId: memberId }], state: { in: ["PENDING", "ACCEPTED", "DECLINED"] } }, orderBy: { createdAt: "desc" }, include: { hackathon: { select: { title: true } }, from: { select: { id: true, name: true, college: true, studentId: true, zing: true } }, to: { select: { id: true, name: true, college: true, zing: true } } } });
  const out: Connections = { received: [], sent: [], connected: [] };
  for (const r of rows) {
    const mine = r.fromId === memberId;
    if (r.state === "ACCEPTED") {
      const o = mine ? r.to : r.from;
      if (o.zing?.linkedin && o.zing.github && o.zing.discord) out.connected.push({ id: r.id, name: o.name, college: o.college, linkedin: o.zing.linkedin, github: o.zing.github, discord: o.zing.discord, hackathon: r.hackathon.title });
    } else if (mine) {
      out.sent.push({ id: r.id, label: `Member ${blindId(r.toId, memberId).slice(0, 2).toUpperCase()}`, hackathon: r.hackathon.title, state: r.state });
    } else if (r.state === "PENDING") {
      const acc = r.from.studentId ? await db.studentAccomplishment.findMany({ where: { studentId: r.from.studentId, type: "HACKATHON" }, select: { date: true }, orderBy: { date: "desc" } }) : [];
      const last = acc.find((a) => a.date)?.date;
      out.received.push({ id: r.id, hackathon: r.hackathon.title, role: r.role, brings: r.brings, took: acc.length ? `${acc.length} hackathon${acc.length === 1 ? "" : "s"}${last ? `, ${last.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}` : ""}` : "No hackathons listed yet" });
    }
  }
  return out;
}

export async function decideRequest(memberId: string, requestId: string, action: "accept" | "decline" | "block") {
  await expireOld();
  const r = await db.teamRequest.findFirst({ where: { id: requestId, toId: memberId, state: "PENDING" } });
  if (!r) throw new HttpError(404, "This request is no longer open.");
  await db.$transaction(async (tx) => {
    // Only one answer can win: the update applies only while the request is still pending (a double click, or two tabs, must not answer twice).
    const won = await tx.teamRequest.updateMany({ where: { id: r.id, state: "PENDING" }, data: { state: action === "accept" ? "ACCEPTED" : "DECLINED", decidedAt: new Date() } });
    if (won.count === 0) throw new HttpError(404, "This request is no longer open.");
    if (action === "block") await tx.memberBlock.upsert({ where: { blockerId_blockedId: { blockerId: memberId, blockedId: r.fromId } }, create: { blockerId: memberId, blockedId: r.fromId }, update: {} });
  });
  await notifyReply(r.id, action === "accept").catch(() => undefined);
}

export async function cancelRequest(memberId: string, requestId: string) {
  const r = await db.teamRequest.updateMany({ where: { id: requestId, fromId: memberId, state: "PENDING" }, data: { state: "CANCELLED", decidedAt: new Date() } });
  if (r.count === 0) throw new HttpError(404, "This request is no longer open.");
}

export async function removeConnection(memberId: string, requestId: string) {
  const r = await db.teamRequest.updateMany({ where: { id: requestId, state: "ACCEPTED", OR: [{ fromId: memberId }, { toId: memberId }] }, data: { state: "CANCELLED", decidedAt: new Date() } });
  if (r.count === 0) throw new HttpError(404, "This connection no longer exists.");
}

/** Report and block (board 73): the other member is blocked both ways, the request ends, and the club team gets a report. The reported member is never told who reported. */
export async function reportRequest(memberId: string, raw: unknown) {
  const v = parseOrThrow(reportSchema, raw);
  const r = await db.teamRequest.findFirst({ where: { id: v.requestId, OR: [{ fromId: memberId }, { toId: memberId }] } });
  if (!r) throw new HttpError(404, "Request not found.");
  const otherId = r.fromId === memberId ? r.toId : r.fromId;
  const report = await db.$transaction(async (tx) => {
    const created = await tx.memberReport.create({ data: { reporterId: memberId, reportedId: otherId, requestId: r.id, reason: v.reason } });
    await tx.memberBlock.upsert({ where: { blockerId_blockedId: { blockerId: memberId, blockedId: otherId } }, create: { blockerId: memberId, blockedId: otherId }, update: {} });
    if (r.state === "PENDING" || r.state === "ACCEPTED") await tx.teamRequest.update({ where: { id: r.id }, data: { state: "CANCELLED", decidedAt: new Date() } });
    return created;
  });
  // Tell the Super Admins (bell and push). Words only name the report, never the people involved.
  await notifyAdmins({ type: "MEMBER_REPORT", title: REPORT_REASONS[v.reason], body: `Report R-${String(report.seq).padStart(4, "0")} needs review`, href: `/hackathons/reports?id=${report.id}`, taskKey: `report:${report.id}`, needsAction: true }).catch(() => undefined);
}

export const reasonLabel = (k: string) => REPORT_REASONS[k as keyof typeof REPORT_REASONS] ?? k;
