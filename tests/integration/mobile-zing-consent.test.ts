import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileZingProfile } from "@/server/mobile/zing-tabs";
import { PUT } from "@/app/api/mobile/hackathons/profile/consent/route";
import { resetData } from "../helpers";

// The two privacy switches from the phone (DC-331): the whole profile goes back through the web's `saveZing`.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mzc ${tag}`, email: `mzc-${tag}@example.test`, emailKey: `mzc-${tag}@example.test`, status: "ACTIVE", college: "Sample College of Technology" } });
const wipe = async () => {
  await db.interest.deleteMany({ where: { name: { startsWith: "Mzc " } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mzc-" } } });
};
const zing = (memberId: string, over: Record<string, unknown> = {}) =>
  db.memberZing.create({ data: { memberId, skills: "Python, SQL", tech: "Django", rolesHave: "Backend", rolesLearn: "UI/UX", contribution: "I can build the backend.", city: "Chennai", travel: "NEAR", linkedin: "https://linkedin.com/in/x", github: "https://github.com/x", discord: "sample_x", useAnswers: false, showCard: false, ...over } });
const put = (h: Record<string, string> | null, body: unknown) => PUT(new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "application/json", ...(h ?? {}) }, body: JSON.stringify(body) }));

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("PUT /api/mobile/hackathons/profile/consent", () => {
  it("turns each switch on and off and changes nothing else, including followed interests (hidden ones too)", async () => {
    const m = await mk("a");
    await zing(m.id);
    const shown = await db.interest.create({ data: { group: "THEME", name: "Mzc Shown", nameKey: "mzc shown" } });
    const hidden = await db.interest.create({ data: { group: "THEME", name: "Mzc Hidden", nameKey: "mzc hidden", active: false } });
    await db.memberInterest.createMany({ data: [{ memberId: m.id, interestId: shown.id }, { memberId: m.id, interestId: hidden.id }] });
    const h = await bearer(m.id);
    expect((await put(h, { useAnswers: true })).status).toBe(200);
    expect(await mobileZingProfile(m.id)).toMatchObject({ useAnswers: true, showCard: false, skills: "Python, SQL", contribution: "I can build the backend.", city: "Chennai", travel: "NEAR", linkedin: "https://linkedin.com/in/x", discord: "sample_x" });
    expect((await put(h, { showCard: true })).status).toBe(200);
    expect(await mobileZingProfile(m.id)).toMatchObject({ useAnswers: true, showCard: true });
    expect((await put(h, { useAnswers: false, showCard: false })).status).toBe(200);
    expect(await mobileZingProfile(m.id)).toMatchObject({ useAnswers: false, showCard: false, skills: "Python, SQL" });
    expect((await db.memberInterest.findMany({ where: { memberId: m.id } })).map((r) => r.interestId).sort()).toEqual([shown.id, hidden.id].sort());
  });

  it("refuses to turn matching on without LinkedIn, GitHub and Discord, and keeps everything as it was", async () => {
    const m = await mk("b");
    await zing(m.id, { github: null });
    const r = await put(await bearer(m.id), { showCard: true });
    expect(r.status).toBe(422);
    expect(JSON.stringify(await r.json())).toContain("Add your LinkedIn, GitHub and Discord to turn on matching.");
    expect(await mobileZingProfile(m.id)).toMatchObject({ showCard: false, useAnswers: false });
    const none = await mk("c"); // no zing row at all
    expect((await put(await bearer(none.id), { useAnswers: true })).status).toBe(422);
  });

  it("changes only the signed-in member, refuses a bad body, and needs a phone sign-in", async () => {
    const a = await mk("d"), b = await mk("e");
    await zing(a.id);
    await zing(b.id);
    await put(await bearer(a.id), { useAnswers: true });
    expect(await mobileZingProfile(b.id)).toMatchObject({ useAnswers: false });
    const h = await bearer(a.id);
    for (const body of [{}, { useAnswers: "yes" }, { showCard: 1 }, { isAdmin: true }]) {
      const r = await put(h, body);
      expect(r.status).toBe(422);
      expect((await r.json()).error).toBe("Choose on or off.");
    }
    expect((await put(null, { useAnswers: true })).status).toBe(401);
  });
});
