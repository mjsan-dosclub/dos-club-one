import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { memberLimit, ipLimit, MEMBER_READS, MEMBER_WRITES } from "@/server/mobile/limits";
import { GET as inviteGet } from "@/app/api/mobile/invite/route";

const get = (ip = "203.0.113.7") => new Request("https://one.test/api/mobile/home", { method: "GET", headers: { "x-forwarded-for": ip } });
const put = (ip = "203.0.113.7") => new Request("https://one.test/api/mobile/personal", { method: "PUT", headers: { "x-forwarded-for": ip } });

beforeEach(async () => {
  await db.rateLimit.deleteMany({ where: { key: { startsWith: "mobile:" } } });
});

describe("per-member limits on the phone's routes (SEC review)", () => {
  it("SEC-RTL-1 reads are allowed up to the limit, then answer 429 with Retry-After and no store", async () => {
    const now = new Date("2026-12-15T10:00:00Z");
    for (let i = 0; i < MEMBER_READS.limit; i++) expect(await memberLimit("m-1", get(), now)).toBeNull();
    const r = await memberLimit("m-1", get(), now);
    expect(r?.status).toBe(429);
    expect(r?.headers.get("Retry-After")).toBe("60");
    expect(r?.headers.get("Cache-Control")).toBe("no-store");
    expect(await r?.json()).toEqual({ error: "too_many_requests" });
  });

  it("SEC-RTL-2 writes have their own, lower limit; reads do not use it up and one member does not slow another", async () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(MEMBER_WRITES.limit).toBeLessThan(MEMBER_READS.limit);
    for (let i = 0; i < MEMBER_WRITES.limit; i++) expect(await memberLimit("m-1", put(), now)).toBeNull();
    expect((await memberLimit("m-1", put(), now))?.status).toBe(429);
    expect(await memberLimit("m-1", get(), now)).toBeNull();
    expect(await memberLimit("m-2", put(), now)).toBeNull();
  });

  it("SEC-RTL-3 the count starts again once the window has passed", async () => {
    const t0 = new Date("2026-12-15T10:00:00Z");
    for (let i = 0; i < MEMBER_WRITES.limit; i++) await memberLimit("m-1", put(), t0);
    expect((await memberLimit("m-1", put(), t0))?.status).toBe(429);
    expect(await memberLimit("m-1", put(), new Date(t0.getTime() + MEMBER_WRITES.windowMs + 1))).toBeNull();
  });
});

describe("per-address limits on the phone's public routes (SEC review)", () => {
  it("SEC-RTL-4 an address over its limit gets 429; another address is not affected", async () => {
    const now = new Date("2026-12-15T10:00:00Z");
    for (let i = 0; i < 3; i++) expect(await ipLimit(get("198.51.100.1"), "t", 3, 60_000, now)).toBeNull();
    expect((await ipLimit(get("198.51.100.1"), "t", 3, 60_000, now))?.status).toBe(429);
    expect(await ipLimit(get("198.51.100.2"), "t", 3, 60_000, now)).toBeNull();
  });

  it("SEC-RTL-5 the real invite route answers 429 after its limit, and an unknown link is still a plain 404 before that", async () => {
    const mk = () => new Request("https://one.test/api/mobile/invite?token=nope", { headers: { "x-forwarded-for": "198.51.100.50" } });
    expect((await inviteGet(mk())).status).toBe(404);
    let last = 404;
    for (let i = 0; i < 200 && last !== 429; i++) last = (await inviteGet(mk())).status;
    expect(last).toBe(429);
  });
});
