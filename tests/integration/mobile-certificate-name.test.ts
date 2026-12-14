import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { GET as list } from "@/app/api/mobile/certificates/route";
import { PUT as confirm } from "@/app/api/mobile/certificates/name/route";
import { resetData } from "../helpers";

// Confirming the certificate name from the phone (DC-334): the web's own function, rule and messages.
const mk = (tag: string, over: Record<string, unknown> = {}) => db.member.create({ data: { name: `Meena ${tag}`, email: `mcn-${tag}@example.test`, emailKey: `mcn-${tag}@example.test`, status: "ACTIVE", ...over } });
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const put = (h: Record<string, string> | null, body: unknown) => confirm(new Request("http://localhost/x", { method: "PUT", headers: { "content-type": "application/json", ...(h ?? {}) }, body: JSON.stringify(body) }));
const wipe = () => db.member.deleteMany({ where: { emailKey: { startsWith: "mcn-" } } });

beforeEach(async () => {
  process.env.APP_ORIGIN = "https://one.example.test";
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("PUT /api/mobile/certificates/name", () => {
  it("saves the name once, marks it confirmed, and the list then shows it confirmed", async () => {
    const m = await mk("a");
    const h = await bearer(m.id);
    const before = await (await list(new Request("http://localhost/x", { headers: h }))).json();
    expect(before).toMatchObject({ nameConfirmed: false, suggestedName: "Meena a" });
    expect((await put(h, { name: "  Meena Kumari R  " })).status).toBe(200);
    const row = await db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect(row.certificateName).toBe("Meena Kumari R");
    expect(row.certificateNameConfirmedAt).not.toBeNull();
    expect((await (await list(new Request("http://localhost/x", { headers: h }))).json()).nameConfirmed).toBe(true);
  });

  it("refuses a second confirmation with the web's message and keeps the first name", async () => {
    const m = await mk("b", { certificateName: "First Name", certificateNameConfirmedAt: new Date() });
    const x = await put(await bearer(m.id), { name: "Other Name" });
    expect(x.status).toBe(409);
    expect((await x.json()).error).toBe("Your certificate name is already confirmed. Ask a Super Admin to change it.");
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).certificateName).toBe("First Name");
  });

  it("refuses a missing, too short or badly written name with the web's messages and saves nothing", async () => {
    const m = await mk("c");
    const h = await bearer(m.id);
    for (const [body, msg] of [[{}, "Enter your name as it should appear on certificates."], [{ name: "A" }, "Enter your name as it should appear on certificates."], [{ name: "Meena 42" }, "Use letters, spaces, dots, hyphens and apostrophes only."], [{ name: "M".repeat(81) }, "Use 80 characters or fewer."]] as const) {
      const x = await put(h, body);
      expect(x.status, JSON.stringify(body)).toBe(422);
      expect((await x.json()).error).toBe(msg);
    }
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).certificateNameConfirmedAt).toBeNull();
  });

  it("needs a phone sign-in", async () => {
    expect((await put(null, { name: "Meena K" })).status).toBe(401);
  });
});
