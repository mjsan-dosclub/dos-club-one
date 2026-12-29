import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession, resolveMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS, resolveMobileSession } from "@/server/mobile/token";
import { GET as meGET } from "@/app/api/mobile/me/route";
import { resetData } from "../helpers";

// DC-371: a member who joined on their own and whose term and grace are over is closed out of the phone app only.
const mk = (tag: string, activatedAt: string) => db.member.create({ data: { name: `Exp ${tag}`, email: `exp-${tag}@example.test`, emailKey: `exp-${tag}@example.test`, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date(activatedAt) } });
const wipe = () => db.member.deleteMany({ where: { emailKey: { startsWith: "exp-" } } });
const phone = (id: string) => createMemberSession(id, { ttlMs: MOBILE_SESSION_MS, kind: "PHONE" });
const me = (token: string) => meGET(new Request("http://localhost/x", { headers: { authorization: `Bearer ${token}` } }));
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("phone app after an own membership ends (DC-371)", () => {
  it("EXP-1 refuses the phone with membership_expired and leaves the website open", async () => {
    const m = await mk("over", daysAgo(400));
    const token = await phone(m.id);
    expect(await resolveMobileSession(token)).toBeNull();
    const r = await me(token);
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ reason: "membership_expired" });
    expect(await resolveMemberSession(await createMemberSession(m.id))).not.toBeNull();
  });

  it("EXP-1 keeps a member inside the term or the 7 days of grace signed in", async () => {
    for (const [tag, days] of [["term", 10], ["grace", 366]] as const) {
      const m = await mk(tag, daysAgo(days));
      expect((await me(await phone(m.id))).status).toBe(200);
    }
  });
});
