import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { GET as passportRoute } from "@/app/api/passport/check/[id]/route";
import { GET as certRoute } from "@/app/api/certificate/check/[id]/route";
import { normaliseEmail } from "@/server/identity/resolve";
import { ensurePassportCard } from "@/server/passport";
import { call, resetData } from "../helpers";

const KEY = "k".repeat(48);
type H = Parameters<typeof call<{ id: string }>>[0];
const passport = passportRoute as unknown as H;
const cert = certRoute as unknown as H;
let n = 0;

/** The helper adds only the visitor address, so these calls wrap the route to add the OSF headers. */
const withHeaders = (h: H, headers: Record<string, string>): H => (req, ctx) => {
  const next = new Request(req, { headers: new Headers([...req.headers.entries(), ...Object.entries(headers)]) });
  return h(next, ctx);
};
const asOsf = (h: H, visitor: string, key = KEY) => withHeaders(h, { "x-osf-key": key, "x-visitor-ip": visitor });

async function card() {
  n++;
  const email = `osc${n}@example.test`;
  const m = await db.member.create({ data: { name: `Osc ${n}`, email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date() } });
  return ensurePassportCard(m.id);
}
async function certificate(id = "OSF-7K4Q-9M2X-TD6B") {
  const c = await card();
  return db.certificate.create({ data: { memberId: c.memberId, certificateId: id, episodeId: 9001, episodeNumber: 21, recipientName: "Asha Ramakrishnan", certificateTitle: "Docs as Code", sessionDate: new Date("2026-12-04"), seconds: 3000 } });
}

beforeEach(async () => {
  await resetData();
  vi.stubEnv("OSF_CHECK_KEY", KEY);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await db.certificate.deleteMany({}); // a certificate row points at a member, which other test files delete
  await resetData();
});

describe("OSF check endpoints (DC-127)", () => {
  it("OSC-01 passport: exact JSON, no-store, and a stranger's malformed or unknown ID gets the same Not found", async () => {
    const c = await card();
    const ok = await call(passport, { params: { id: c.passportId.toLowerCase() }, ip: "10.1.0.1" });
    expect(ok.status).toBe(200);
    expect(Object.keys(ok.json).sort()).toEqual(["issuedAt", "passportId", "status"]);
    expect(ok.res.headers.get("cache-control")).toBe("no-store");
    const a = await call(passport, { params: { id: "DOSCLUB-PASS-AAAA-BBBB" }, ip: "10.1.0.2" });
    const b = await call(passport, { params: { id: "nonsense" }, ip: "10.1.0.2" });
    expect([a.status, b.status]).toEqual([404, 404]);
    expect(a.json).toEqual(b.json);
  });

  it("OSC-02 certificate: exact JSON for valid and revoked, nothing about minutes or the student account", async () => {
    await certificate();
    const v = await call(cert, { params: { id: "osf-7k4q-9m2x-td6b" }, ip: "10.1.1.1" });
    expect(v.status).toBe(200);
    expect(v.json).toEqual({ state: "valid", kind: "PARTICIPATION", certificateId: "OSF-7K4Q-9M2X-TD6B", recipientName: "ASHA RAMAKRISHNAN", certificateTitle: "Docs as Code", episodeNumber: 21, sessionTitle: null, sessionDate: "2026-12-04", issuedAt: expect.any(String), speaker: null });
    expect(v.text).not.toMatch(/seconds|3000|memberId/);
    await db.certificate.updateMany({ data: { status: "REVOKED", revokedAt: new Date(), revokedBy: "admin@example.test", revokedReason: "Issued in error" } });
    expect((await call(cert, { params: { id: "OSF-7K4Q-9M2X-TD6B" }, ip: "10.1.1.2" })).json.state).toBe("revoked");
    expect((await call(cert, { params: { id: "OSF-AAAA-BBBB-CCCC" }, ip: "10.1.1.3" })).status).toBe(404);
  });

  it("OSC-03 a malformed ID costs no database write and does not use up the limit", async () => {
    for (let i = 0; i < 40; i++) expect((await call(passport, { params: { id: "x" }, ip: "10.1.2.1" })).status).toBe(404);
    expect(await db.rateLimit.count({ where: { key: { startsWith: "chk" } } })).toBe(0);
    for (let i = 0; i < 40; i++) expect((await call(cert, { params: { id: "../etc" }, ip: "10.1.2.1" })).status).toBe(404);
    expect(await db.rateLimit.count({ where: { key: { startsWith: "chk" } } })).toBe(0);
  });

  it("OSC-04 30 lookups a minute per visitor; another visitor is not affected; 429 carries Retry-After", async () => {
    const c = await card();
    let limited = 0;
    let last = await call(passport, { params: { id: c.passportId }, ip: "10.1.3.1" });
    for (let i = 0; i < 39; i++) {
      last = await call(passport, { params: { id: c.passportId }, ip: "10.1.3.1" });
      if (last.status === 429) limited++;
    }
    expect(limited).toBe(10);
    expect(last.res.headers.get("retry-after")).toBe("60");
    expect((await call(passport, { params: { id: c.passportId }, ip: "10.1.3.2" })).status).toBe(200);
  });

  it("OSC-05 with the right OSF key the visitor address is counted, not OSF's server; many visitors through one server are not blocked together", async () => {
    const c = await card();
    for (let v = 1; v <= 40; v++) expect((await call(asOsf(passport, `203.0.113.${v}`), { params: { id: c.passportId }, ip: "76.76.21.1" })).status).toBe(200);
    // the same visitor address is still limited
    let limited = 0;
    for (let i = 0; i < 35; i++) if ((await call(asOsf(passport, "203.0.113.200"), { params: { id: c.passportId }, ip: "76.76.21.1" })).status === 429) limited++;
    expect(limited).toBe(5);
  });

  it("OSC-06 a wrong or missing key, or no key set on the server, is treated as an ordinary caller: X-Visitor-IP is ignored", async () => {
    const c = await card();
    for (const h of [asOsf(passport, "203.0.113.50", "wrong"), withHeaders(passport, { "x-visitor-ip": "203.0.113.50" })]) {
      let limited = 0;
      for (let i = 0; i < 35; i++) if ((await call(h, { params: { id: c.passportId }, ip: "10.1.4.1" })).status === 429) limited++;
      expect(limited).toBe(5); // counted on the caller's own address, so a spoofed visitor address gives no extra room
      await db.rateLimit.deleteMany({});
    }
    vi.stubEnv("OSF_CHECK_KEY", "");
    for (let v = 1; v <= 31; v++) await call(asOsf(passport, `203.0.113.${v}`, ""), { params: { id: c.passportId }, ip: "10.1.4.2" });
    expect((await call(asOsf(passport, "203.0.113.99", ""), { params: { id: c.passportId }, ip: "10.1.4.2" })).status).toBe(429);
  });

  it("OSC-07 a visitor who misses 5 times is blocked 15 minutes (keyed callers only); a hit does not clear it", async () => {
    // well-formed IDs that do not exist count as misses
    for (let i = 0; i < 5; i++) expect((await call(asOsf(passport, "203.0.113.77"), { params: { id: `DOSCLUB-PASS-AAAA-BBB${"CDEFG"[i]}` }, ip: "76.76.21.2" })).status).toBe(404);
    const c = await card();
    expect((await call(asOsf(passport, "203.0.113.77"), { params: { id: c.passportId }, ip: "76.76.21.2" })).status).toBe(429);
    expect((await call(asOsf(passport, "203.0.113.78"), { params: { id: c.passportId }, ip: "76.76.21.2" })).status).toBe(200);
  });

  it("OSC-08 a global ceiling of 600 a minute per endpoint protects the database", async () => {
    const c = await card();
    await db.rateLimit.create({ data: { key: "chk-global:passport", count: 600, windowStart: new Date() } });
    const r = await call(passport, { params: { id: c.passportId }, ip: "10.1.5.1" });
    expect(r.status).toBe(429);
    expect((await call(cert, { params: { id: "OSF-AAAA-BBBB-CCCC" }, ip: "10.1.5.1" })).status).toBe(404); // the certificate endpoint has its own ceiling
  });
});
