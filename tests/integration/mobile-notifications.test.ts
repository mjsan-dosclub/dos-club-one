import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileNotifications } from "@/server/mobile/notifications";
import { GET as listGET } from "@/app/api/mobile/notifications/route";
import { POST as clearPOST } from "@/app/api/mobile/notifications/clear/route";
import { resetData } from "../helpers";

// Board M13 (Notifications), DC-299. The phone lists the same open nudges as the web page.
let a: string, b: string;
const mk = (tag: string) => db.member.create({ data: { name: `Mnt ${tag}`, email: `mnt-${tag}@example.test`, emailKey: `mnt-${tag}@example.test`, status: "ACTIVE" } });
const nudge = (memberId: string, key: string, title: string, over: Record<string, unknown> = {}) =>
  db.nudge.create({ data: { memberId, kind: "SESSION_DONE", key, title, body: `${title} body`, href: "/events", ...over } });
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const wipe = async () => {
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mnt-" } } });
};

beforeEach(async () => {
  await resetData();
  await wipe();
  a = (await mk("a")).id;
  b = (await mk("b")).id;
});
afterAll(wipe);

describe("mobile notifications", () => {
  it("lists the student's open nudges newest first with the count, leaving out dismissed, hidden and other students' ones", async () => {
    await nudge(a, "k1", "Older", { createdAt: new Date("2026-12-01T00:00:00Z") });
    await nudge(a, "k2", "Newer", { createdAt: new Date("2026-12-02T00:00:00Z") });
    await nudge(a, "k3", "Dismissed", { dismissedAt: new Date() });
    await nudge(a, "k4", "Hidden baseline", { kind: "TARGET_ROLE" });
    await nudge(b, "k5", "Someone else");
    const n = await mobileNotifications(a);
    expect(n.count).toBe(2);
    expect(n.items.map((i) => i.title)).toEqual(["Newer", "Older"]);
    expect(Object.keys(n.items[0]).sort()).toEqual(["body", "createdAt", "id", "kind", "title"]);
  });

  it("Clear all clears only the caller's nudges; the routes need a phone session", async () => {
    await nudge(a, "k1", "One");
    await nudge(b, "k2", "Other");
    expect((await listGET(new Request("http://localhost/api/mobile/notifications"))).status).toBe(401);
    expect((await clearPOST(new Request("http://localhost/api/mobile/notifications/clear", { method: "POST" }))).status).toBe(401);
    const res = await clearPOST(new Request("http://localhost/api/mobile/notifications/clear", { method: "POST", headers: await bearer(a) }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ cleared: 1 });
    const mine = await listGET(new Request("http://localhost/api/mobile/notifications", { headers: await bearer(a) }));
    expect(((await mine.json()) as { count: number }).count).toBe(0);
    expect((await mobileNotifications(b)).count).toBe(1);
  });
});
