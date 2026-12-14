import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { PUT as follow } from "@/app/api/mobile/hackathons/interests/route";
import { GET as savedGET } from "@/app/api/mobile/hackathons/saved/route";
import { resetData } from "../helpers";

// Following and unfollowing an interest from Saved and alerts on the phone (DC-338): the web's own setFollow.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mfi ${tag}`, email: `mfi-${tag}@example.test`, emailKey: `mfi-${tag}@example.test`, status: "ACTIVE" } });
const interest = (n: string, over: Record<string, unknown> = {}) => db.interest.create({ data: { group: "THEME", name: `Mfi ${n}`, nameKey: `mfi ${n}`, active: true, ...over } });
const put = (h: Record<string, string> | null, body: unknown) => follow(new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "application/json", ...(h ?? {}) }, body: JSON.stringify(body) }));
const wipe = async () => {
  await db.interest.deleteMany({ where: { name: { startsWith: "Mfi " } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mfi-" } } });
};
const followed = async (memberId: string) => (await db.memberInterest.findMany({ where: { memberId } })).map((r) => r.interestId);

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("PUT /api/mobile/hackathons/interests", () => {
  it("follows, is safe to repeat, unfollows, and Saved and alerts shows it", async () => {
    const m = await mk("a");
    const i = await interest("one");
    const h = await bearer(m.id);
    expect((await put(h, { interestId: i.id, on: true })).status).toBe(200);
    expect((await put(h, { interestId: i.id, on: true })).status).toBe(200);
    expect(await followed(m.id)).toEqual([i.id]);
    const saved = await (await savedGET(new Request("http://localhost/x", { headers: h }))).json();
    expect(saved.interests.flatMap((g: { items: { id: string; on: boolean }[] }) => g.items).find((x: { id: string }) => x.id === i.id).on).toBe(true);
    expect((await put(h, { interestId: i.id, on: false })).status).toBe(200);
    expect(await followed(m.id)).toEqual([]);
  });

  it("changes only that one interest and only the signed-in member", async () => {
    const [a, b] = [await mk("b1"), await mk("b2")];
    const [i1, i2] = [await interest("two"), await interest("three")];
    await db.memberInterest.create({ data: { memberId: a.id, interestId: i2.id } });
    await db.memberInterest.create({ data: { memberId: b.id, interestId: i1.id } });
    await put(await bearer(a.id), { interestId: i1.id, on: true });
    expect((await followed(a.id)).sort()).toEqual([i1.id, i2.id].sort());
    expect(await followed(b.id)).toEqual([i1.id]);
    await put(await bearer(a.id), { interestId: i1.id, on: false });
    expect(await followed(b.id)).toEqual([i1.id]);
  });

  it("refuses a hidden or unknown interest and a bad body with the web's message, and needs a sign-in", async () => {
    const m = await mk("c");
    const hidden = await interest("hidden", { active: false });
    const h = await bearer(m.id);
    for (const body of [{ interestId: hidden.id, on: true }, { interestId: "00000000-0000-4000-8000-000000000000", on: true }, { interestId: "nope", on: true }]) {
      const x = await put(h, body);
      expect(x.status, JSON.stringify(body)).toBe(422);
      expect((await x.json()).error).toBe("Pick interests from the lists.");
    }
    const y = await put(h, { interestId: hidden.id });
    expect(y.status).toBe(422);
    expect((await y.json()).error).toBe("Choose on or off.");
    expect(await followed(m.id)).toEqual([]);
    expect((await put(null, { interestId: hidden.id, on: true })).status).toBe(401);
  });
});
