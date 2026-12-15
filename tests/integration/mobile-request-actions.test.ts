import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { POST as act } from "@/app/api/mobile/hackathons/requests/[id]/route";
import { POST as report } from "@/app/api/mobile/hackathons/requests/[id]/report/route";
import { resetData } from "../helpers";

// Answering, cancelling, removing and reporting a request from the phone (DC-333): the web's own functions.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mra ${tag}`, email: `mra-${tag}@example.test`, emailKey: `mra-${tag}@example.test`, status: "ACTIVE", college: "Sample College of Technology" } });
const wipe = async () => {
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://mra.example.test/" } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mra-" } } });
};
let n = 0;
const ev = () =>
  db.hackathonEvent.create({ data: { title: "Sample Hackathon", organizer: "Sample Organizer", officialUrl: `https://mra.example.test/${++n}`, format: "ONLINE", regStatus: "OPEN", startsOn: new Date("2027-01-12"), endsOn: new Date("2027-01-14"), regDeadline: new Date("2027-01-08"), description: "An education hackathon.", state: "APPROVED" } });
const call = (fn: typeof act, id: string, h: Record<string, string> | null, body: unknown) =>
  fn(new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json", ...(h ?? {}) }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
async function setup(tag: string, state = "PENDING") {
  const from = await mk(`${tag}f`), to = await mk(`${tag}t`);
  const e = await ev();
  const r = await db.teamRequest.create({ data: { fromId: from.id, toId: to.id, hackathonId: e.id, state: state as never } });
  return { from, to, r };
}
const stateOf = async (id: string) => (await db.teamRequest.findUniqueOrThrow({ where: { id } })).state;

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("POST /api/mobile/hackathons/requests/[id]", () => {
  it("the receiver accepts, declines or blocks; a block also stops that member asking again", async () => {
    for (const [action, state] of [["accept", "ACCEPTED"], ["decline", "DECLINED"], ["block", "DECLINED"]] as const) {
      await wipe();
      const { from, to, r } = await setup(action);
      expect((await call(act, r.id, await bearer(to.id), { action })).status).toBe(200);
      expect(await stateOf(r.id)).toBe(state);
      expect(await db.memberBlock.count({ where: { blockerId: to.id, blockedId: from.id } })).toBe(action === "block" ? 1 : 0);
    }
  });

  it("the sender cancels a waiting request; either side removes a connection", async () => {
    const a = await setup("c");
    expect((await call(act, a.r.id, await bearer(a.from.id), { action: "cancel" })).status).toBe(200);
    expect(await stateOf(a.r.id)).toBe("CANCELLED");
    const b = await setup("d", "ACCEPTED");
    expect((await call(act, b.r.id, await bearer(b.to.id), { action: "remove" })).status).toBe(200);
    expect(await stateOf(b.r.id)).toBe("CANCELLED");
  });

  it("refuses with the web's message when the request is not yours to answer or cancel", async () => {
    const { from, to, r } = await setup("e");
    const err = async (id: string, who: Record<string, string>, body: unknown) => { const x = await call(act, id, who, body); return { s: x.status, e: (await x.json()).error as string }; };
    expect(await err(r.id, await bearer(from.id), { action: "accept" })).toMatchObject({ s: 404, e: "This request is no longer open." }); // the sender cannot answer
    expect(await err(r.id, await bearer(to.id), { action: "cancel" })).toMatchObject({ s: 404 }); // the receiver cannot cancel
    expect(await stateOf(r.id)).toBe("PENDING");
  });

  it("refuses an unknown action or a bad id, and needs a phone sign-in", async () => {
    const { to, r } = await setup("f");
    const h = await bearer(to.id);
    const x = await call(act, r.id, h, { action: "delete" });
    expect(x.status).toBe(422);
    expect((await x.json()).error).toBe("Choose what to do with this request.");
    expect((await call(act, "nope", h, { action: "accept" })).status).toBe(404);
    expect(await stateOf(r.id)).toBe("PENDING");
    expect((await call(act, r.id, null, { action: "accept" })).status).toBe(401);
  });
});

describe("POST /api/mobile/hackathons/requests/[id]/report", () => {
  it("reports and blocks, ends the request and records the report privately", async () => {
    const { from, to, r } = await setup("g");
    const x = await call(report, r.id, await bearer(to.id), { reason: "HARASSMENT" });
    expect(x.status).toBe(201);
    expect(await stateOf(r.id)).toBe("CANCELLED");
    expect(await db.memberReport.count({ where: { reporterId: to.id, reportedId: from.id, reason: "HARASSMENT" } })).toBe(1);
    expect(await db.memberBlock.count({ where: { blockerId: to.id, blockedId: from.id } })).toBe(1);
  });

  it("asks for a reason, refuses a stranger's request, and needs a sign-in", async () => {
    const { to, r } = await setup("h");
    const stranger = await mk("hs");
    const none = await call(report, r.id, await bearer(to.id), {});
    expect(none.status).toBe(422);
    expect(JSON.stringify(await none.json())).toContain("Choose what went wrong.");
    expect((await call(report, r.id, await bearer(stranger.id), { reason: "SPAM" })).status).toBe(404);
    expect((await call(report, r.id, null, { reason: "SPAM" })).status).toBe(401);
    expect(await db.memberReport.count()).toBe(0);
  });
});
