import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { checkPassport } from "@/server/passport";
import { GET as statusGET } from "@/app/api/mobile/passport/status/route";
import { resetData } from "../helpers";

// The public Passport check for the member's own passport, inside the phone app (DC-335). Same answer as the web's public page.
const mk = (tag: string, over: Record<string, unknown> = {}) => db.member.create({ data: { name: `Pst ${tag}`, email: `mps-${tag}@example.test`, emailKey: `mps-${tag}@example.test`, status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date("2026-12-04T00:00:00Z"), ...over } });
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const get = (h: Record<string, string> | null) => statusGET(new Request("http://localhost/x", { headers: h ?? {} }));
const wipe = () => db.member.deleteMany({ where: { emailKey: { startsWith: "mps-" } } });

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("GET /api/mobile/passport/status", () => {
  it("gives the same status, ID and issue date the public page gives, and nothing about the person", async () => {
    const m = await mk("a");
    const x = await get(await bearer(m.id));
    expect(x.status).toBe(200);
    const body = await x.json();
    expect(Object.keys(body).sort()).toEqual(["issuedAt", "passportId", "status"]);
    expect(body.status).toBe("active");
    expect(body.passportId).toMatch(/^[A-Z0-9-]+$/);
    expect(await checkPassport(body.passportId, "203.0.113.9")).toMatchObject({ state: "found", status: "active", passportId: body.passportId, issuedAt: body.issuedAt });
    expect(JSON.stringify(body)).not.toContain("Pst");
  });

  it("is the member's own passport and the same one every time", async () => {
    const [a, b] = [await mk("b1"), await mk("b2")];
    const first = await (await get(await bearer(a.id))).json();
    const again = await (await get(await bearer(a.id))).json();
    const other = await (await get(await bearer(b.id))).json();
    expect(again).toEqual(first);
    expect(other.passportId).not.toBe(first.passportId);
  });

  it("needs a phone sign-in", async () => {
    expect((await get(null)).status).toBe(401);
  });
});
