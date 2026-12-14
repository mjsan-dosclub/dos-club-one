import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileSaved } from "@/server/mobile/zing-tabs";
import { PUT } from "@/app/api/mobile/hackathons/alerts/route";
import { resetData } from "../helpers";

// Push alert switches from the phone (DC-329): the web's own `setAlert`.
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string) => db.member.create({ data: { name: `Mza ${tag}`, email: `mza-${tag}@example.test`, emailKey: `mza-${tag}@example.test`, status: "ACTIVE", college: "Sample College of Technology" } });
const wipe = () => db.member.deleteMany({ where: { emailKey: { startsWith: "mza-" } } });
const put = (h: Record<string, string> | null, body: unknown) => PUT(new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "application/json", ...(h ?? {}) }, body: JSON.stringify(body) }));
const alerts = async (id: string) => Object.fromEntries((await mobileSaved(id)).alerts.map((a) => [a.key, a.on]));

beforeEach(async () => {
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("PUT /api/mobile/hackathons/alerts", () => {
  it("turns each of the six alerts on and off, and the Saved page reads the new value", async () => {
    const m = await mk("a");
    const h = await bearer(m.id);
    for (const key of ["alertNewMatch", "alertDeadline", "alertRequests", "alertWeekly", "quietHours", "dailyCap"]) {
      const before = (await alerts(m.id))[key];
      expect((await put(h, { key, on: !before })).status).toBe(200);
      expect((await alerts(m.id))[key]).toBe(!before);
      expect((await put(h, { key, on: before })).status).toBe(200);
      expect((await alerts(m.id))[key]).toBe(before);
    }
  });

  it("changes only the signed-in member's own alert", async () => {
    const a = await mk("b"), b = await mk("c");
    const before = (await alerts(b.id)).alertDeadline;
    await put(await bearer(a.id), { key: "alertDeadline", on: !before });
    expect((await alerts(b.id)).alertDeadline).toBe(before);
  });

  it("refuses an unknown alert or a missing value with a message, and needs a phone sign-in", async () => {
    const h = await bearer((await mk("d")).id);
    for (const body of [{ key: "isAdmin", on: true }, { key: "alertWeekly" }, { key: "alertWeekly", on: "yes" }, {}]) {
      const r = await put(h, body);
      expect(r.status).toBe(422);
      expect((await r.json()).error).toBe("Unknown alert.");
    }
    expect((await put(null, { key: "alertWeekly", on: true })).status).toBe(401);
  });
});
