import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { PUT } from "@/app/api/mobile/hackathons/saves/route";
import { resetData } from "../helpers";

// Saving a hackathon from the phone (DC-330): the web's own `toggleSave`.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mhs ${tag}`, email: `mhs-${tag}@example.test`, emailKey: `mhs-${tag}@example.test`, status: "ACTIVE" } });
const wipe = async () => {
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://mhs.example.test/" } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mhs-" } } });
};
const ev = (n: string, state = "APPROVED") =>
  db.hackathonEvent.create({ data: { title: `Sample Hackathon ${n}`, organizer: "Sample Organizer", officialUrl: `https://mhs.example.test/${n}`, format: "ONLINE", regStatus: "OPEN", startsOn: new Date("2027-01-12"), endsOn: new Date("2027-01-14"), regDeadline: new Date("2027-01-08"), description: "An education hackathon.", state } });
const put = (h: Record<string, string> | null, body: unknown) => PUT(new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "application/json", ...(h ?? {}) }, body: JSON.stringify(body) }));
const saved = (memberId: string, hackathonId: string) => db.hackathonSave.count({ where: { memberId, hackathonId } });

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("PUT /api/mobile/hackathons/saves", () => {
  it("saves and unsaves, and saving twice is harmless", async () => {
    const m = await mk("a");
    const e = await ev("one");
    const h = await bearer(m.id);
    expect((await put(h, { hackathonId: e.id, on: true })).status).toBe(200);
    expect((await put(h, { hackathonId: e.id, on: true })).status).toBe(200);
    expect(await saved(m.id, e.id)).toBe(1);
    expect((await put(h, { hackathonId: e.id, on: false })).status).toBe(200);
    expect(await saved(m.id, e.id)).toBe(0);
  });

  it("saves only for the signed-in member", async () => {
    const a = await mk("b"), b = await mk("c");
    const e = await ev("two");
    await put(await bearer(a.id), { hackathonId: e.id, on: true });
    expect(await saved(b.id, e.id)).toBe(0);
  });

  it("refuses a hackathon that is not listed, a bad id or a missing value, and needs a phone sign-in", async () => {
    const m = await mk("d");
    const draft = await ev("three", "DRAFT");
    const h = await bearer(m.id);
    for (const body of [{ hackathonId: draft.id, on: true }, { hackathonId: "00000000-0000-4000-8000-000000000000", on: true }, { hackathonId: "x", on: true }, { hackathonId: draft.id }, {}]) {
      const r = await put(h, body);
      expect(r.status).toBe(404);
      expect((await r.json()).error).toBe("This hackathon is no longer listed.");
    }
    expect(await saved(m.id, draft.id)).toBe(0);
    expect((await put(null, { hackathonId: draft.id, on: true })).status).toBe(401);
  });
});
