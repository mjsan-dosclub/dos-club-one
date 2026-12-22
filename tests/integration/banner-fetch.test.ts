import { describe, it, expect, beforeEach } from "vitest";
import sharp from "sharp";
import { resetData, makeAdmin } from "../helpers";
import { db } from "@/lib/db";
import { downloadBanner, isPrivateAddress } from "@/server/banner-fetch";
import { changeHackathon, createHackathon } from "@/server/hackathons";
import type { SessionAdmin } from "@/server/auth/session";

const png = (w = 2400, h = 1600) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 10, g: 90, b: 160 } } }).png().toBuffer();
const reply = (body: Buffer | string, init: ResponseInit = {}) => new Response(new Uint8Array(typeof body === "string" ? Buffer.from(body) : body), { status: 200, ...init });
const okDns = async () => ["93.184.216.34"];
const deps = (f: (u: string) => Response | Promise<Response>, resolve = okDns) => ({ fetchImpl: (async (u: URL | string) => f(String(u))) as unknown as typeof fetch, resolve });
let a: SessionAdmin;
beforeEach(async () => { await resetData(); const m = await makeAdmin("SUPER_ADMIN"); a = { id: m.admin.id, email: m.admin.email, name: m.admin.name, role: "SUPER_ADMIN", totpEnabled: true, canExport: false }; });

describe("banner download on approval (DC-118)", () => {
  it("BNR01 a picture on another site is fetched once, shrunk to a small WebP and returned as a stored picture", async () => {
    const out = await downloadBanner("https://img.example.test/a.png", deps(async () => reply(await png())));
    expect(out).toMatch(/^data:image\/webp;base64,/);
    const meta = await sharp(Buffer.from(out!.split(",")[1]!, "base64")).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 1000, 563]);
    expect(out!.length).toBeLessThan(200_000); // frugal: a card picture, not a poster
  });
  it("BNR02 nothing unsafe is fetched: http, private or local addresses, redirects into them, non-pictures, oversize", async () => {
    const never = deps(() => { throw new Error("must not fetch"); });
    expect(await downloadBanner("http://img.example.test/a.png", never)).toBeNull();
    expect(await downloadBanner("https://127.0.0.1/a.png", never)).toBeNull();
    expect(await downloadBanner("https://internal.example.test/a.png", deps(() => reply("x"), async () => ["10.0.0.5"]))).toBeNull();
    expect(await downloadBanner("https://img.example.test/a.png", deps(() => new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest" } })))).toBeNull();
    expect(await downloadBanner("https://img.example.test/a.png", deps(() => reply("<svg/>")))).toBeNull();
    expect(await downloadBanner("https://img.example.test/a.png", deps(() => reply(Buffer.alloc(6 * 1024 * 1024, 1))))).toBeNull();
    expect(await downloadBanner("https://img.example.test/a.png", deps(() => new Response("no", { status: 404 })))).toBeNull();
    expect([isPrivateAddress("192.168.1.1"), isPrivateAddress("::1"), isPrivateAddress("fd00::1"), isPrivateAddress("8.8.8.8")]).toEqual([true, true, true, false]);
  });
  it("BNR03 approval never fails because of a banner: a bad link stays as the link", async () => {
    const form = (over: object = {}) => ({ title: "Hack", organizer: "Org", officialUrl: "https://hack.example.test", format: "ONLINE", regStatus: "OPEN", startsOn: "2027-02-01", endsOn: "2027-02-03", prizeKind: "NOT_ANNOUNCED", rewards: [], bannerUrl: "https://nowhere.invalid/b.png", ...over });
    const { id } = await createHackathon(a, form());
    await changeHackathon(a, id, "approve", form());
    const row = await db.hackathonEvent.findUniqueOrThrow({ omit: { bannerUrl: false }, where: { id } });
    expect([row.state, row.bannerUrl]).toEqual(["APPROVED", "https://nowhere.invalid/b.png"]);
  });
});
