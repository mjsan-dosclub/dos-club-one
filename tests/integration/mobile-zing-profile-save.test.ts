import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET as profileGET, PUT as profilePUT } from "@/app/api/mobile/hackathons/profile/route";
import { resetData } from "../helpers";

// Saving the Zing profile from the phone (DC-337): the web's own saveZing, so the same rules and messages.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mzp ${tag}`, email: `mzp-${tag}@example.test`, emailKey: `mzp-${tag}@example.test`, status: "ACTIVE" } });
const put = (h: Record<string, string> | null, body: unknown) => profilePUT(new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "application/json", ...(h ?? {}) }, body: JSON.stringify(body) }));
const wipe = async () => {
  await db.interest.deleteMany({ where: { name: { startsWith: "Mzp " } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mzp-" } } });
};
const interest = (n: string, over: Record<string, unknown> = {}) => db.interest.create({ data: { group: "THEME", name: `Mzp ${n}`, nameKey: `mzp ${n}`, active: true, ...over } });
const LINKS = { linkedin: "https://linkedin.com/in/meena", github: "https://github.com/meena", discord: "meena_k" };
const FULL = { skills: "React, research", tech: "TypeScript", rolesHave: "Backend", rolesLearn: "User research", contribution: "I can build the backend and present.", city: "Chennai", travel: "NEAR", ...LINKS };

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("PUT /api/mobile/hackathons/profile", () => {
  it("saves every field and the followed interests, and the profile reads back the same", async () => {
    const m = await mk("a");
    const [i1, i2] = [await interest("one"), await interest("two")];
    const h = await bearer(m.id);
    expect((await put(h, { ...FULL, interestIds: [i1.id, i2.id] })).status).toBe(200);
    const back = await (await profileGET(new Request("http://localhost/x", { headers: h }))).json();
    expect(back).toMatchObject({ ...FULL, useAnswers: false, showCard: false });
    const on = back.interests.flatMap((g: { items: { id: string; on: boolean }[] }) => g.items.filter((i) => i.on).map((i) => i.id));
    expect(on.sort()).toEqual([i1.id, i2.id].sort());
  });

  it("keeps the two switches as saved when the phone does not send them, and a hidden interest the member follows", async () => {
    const m = await mk("b");
    const hidden = await interest("hidden", { active: false });
    const shown = await interest("shown");
    await db.memberZing.create({ data: { memberId: m.id, ...LINKS, useAnswers: true, showCard: true } });
    await db.memberInterest.create({ data: { memberId: m.id, interestId: hidden.id } });
    expect((await put(await bearer(m.id), { ...FULL, interestIds: [shown.id] })).status).toBe(200);
    expect(await db.memberZing.findUniqueOrThrow({ where: { memberId: m.id } })).toMatchObject({ useAnswers: true, showCard: true, city: "Chennai" });
    expect((await db.memberInterest.findMany({ where: { memberId: m.id } })).map((r) => r.interestId).sort()).toEqual([hidden.id, shown.id].sort());
  });

  it("refuses with the web's messages and field names, and saves nothing", async () => {
    const m = await mk("c");
    const h = await bearer(m.id);
    const cases: [Record<string, unknown>, string, string][] = [
      [{ ...FULL, linkedin: "https://example.com/x" }, "linkedin", "LinkedIn profile: use a link like https://linkedin.com/in/yourname"],
      [{ ...FULL, contribution: "short" }, "contribution", "What you can contribute: 8 to 800 characters."],
      [{ ...FULL, discord: "a" }, "discord", "Discord username: 2 to 32 letters, numbers, dots or underscores."],
      [{ ...FULL, travel: "MOON" }, "travel", "Choose how far you can go."],
      [{ ...FULL, useAnswers: true, linkedin: "" }, "linkedin", "Add your LinkedIn, GitHub and Discord to turn on matching."],
    ];
    for (const [body, field, msg] of cases) {
      const x = await put(h, body);
      expect(x.status, field).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(await x.json()), field).toContain(msg);
    }
    expect(await db.memberZing.count({ where: { memberId: m.id } })).toBe(0);
  });

  it("refuses an interest that is not on the list, a body that is not an object, and needs a sign-in", async () => {
    const m = await mk("d");
    const h = await bearer(m.id);
    const x = await put(h, { ...FULL, interestIds: ["00000000-0000-4000-8000-000000000000"] });
    expect(x.status).toBe(422);
    expect((await x.json()).error).toBe("Pick interests from the lists.");
    expect((await put(h, [1, 2])).status).toBe(400);
    expect((await put(null, FULL)).status).toBe(401);
    expect(await db.memberZing.count({ where: { memberId: m.id } })).toBe(0);
  });

  it("changes only the signed-in member's own profile", async () => {
    const [a, b] = [await mk("e1"), await mk("e2")];
    await db.memberZing.create({ data: { memberId: b.id, city: "Madurai" } });
    await put(await bearer(a.id), { ...FULL });
    expect((await db.memberZing.findUniqueOrThrow({ where: { memberId: b.id } })).city).toBe("Madurai");
  });
});
