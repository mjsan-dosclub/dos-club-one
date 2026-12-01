import { describe, it, expect, beforeEach, afterEach } from "vitest";
import sharp from "sharp";
import { makeAdmin, resetData, call, signedIn } from "../helpers";
import { processImage, uploadEventImage } from "@/server/media";
import { POST } from "@/app/api/events/media/route";
import { HttpError } from "@/server/http";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const pic = (w: number, h: number, format: "png" | "jpeg" = "png") => sharp({ create: { width: w, height: h, channels: 3, background: { r: 20, g: 120, b: 60 } } })[format]().toBuffer();

const ENV = { SUPABASE_URL: "https://proj.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service-test-key" };
let saved: Record<string, string | undefined>;
beforeEach(async () => {
  await resetData();
  saved = { u: process.env.SUPABASE_URL, k: process.env.SUPABASE_SERVICE_ROLE_KEY };
  Object.assign(process.env, ENV);
});
afterEach(() => {
  if (saved.u === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = saved.u;
  if (saved.k === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = saved.k;
});

describe("media processing and upload", () => {
  it("MED03 a big picture is cropped from the centre to the kind's shape and saved as WebP, never enlarged", async () => {
    const out = await processImage(await pic(3000, 2000, "jpeg"), "cover");
    const m = await sharp(out).metadata();
    expect([m.format, m.width, m.height]).toEqual(["webp", 1600, 900]);
    const sq = await sharp(await processImage(await pic(1000, 600), "profile")).metadata();
    expect([sq.width, sq.height]).toEqual([600, 600]); // smaller than 800: cropped square, not enlarged
  });
  it("MED04 upload sends the bytes to Supabase with the service key and returns the public link; only the shrunk WebP is sent", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fake = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;
    const admin = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    const r = await uploadEventImage({ buffer: await pic(1200, 1200), kind: "profile", actor: admin, fetchImpl: fake });
    expect(r.url).toMatch(/^https:\/\/proj\.supabase\.co\/storage\/v1\/object\/public\/event-media\/events\/profile-[0-9a-f-]{36}\.webp$/);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toMatch(/^https:\/\/proj\.supabase\.co\/storage\/v1\/object\/event-media\/events\/profile-/);
    const h = new Headers(calls[0]!.init.headers);
    expect(h.get("authorization")).toBeNull(); // not a JWT: apikey only (MED09)
    expect(h.get("apikey")).toBe("service-test-key");
    expect(h.get("content-type")).toBe("image/webp");
    expect((await sharp(calls[0]!.init.body as Buffer).metadata()).format).toBe("webp");
  });
  it("MED09 a new-style secret key goes only in the apikey header; an old JWT service key goes in both", async () => {
    const seen: Headers[] = [];
    const fake = (async (_u: string, init: RequestInit) => { seen.push(new Headers(init.headers)); return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;
    const admin = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    const buffer = await pic(50, 50);
    process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test_value";
    await uploadEventImage({ buffer, kind: "cover", actor: admin, fetchImpl: fake });
    expect(seen[0]!.get("apikey")).toBe("sb_secret_test_value");
    expect(seen[0]!.get("authorization")).toBeNull();
    process.env.SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2ln";
    await uploadEventImage({ buffer, kind: "cover", actor: admin, fetchImpl: fake });
    expect(seen[1]!.get("authorization")).toBe("Bearer eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2ln");
  });
  it("MED05 wrong types are refused: SVG, GIF, text pretending to be an image, and files that cannot be decoded", async () => {
    const admin = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    const never = (async () => { throw new Error("must not upload"); }) as unknown as typeof fetch;
    for (const bad of [Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), Buffer.from("GIF89a....."), Buffer.from("hello world"), Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(50, 1)])]) {
      await expect(uploadEventImage({ buffer: bad, kind: "cover", actor: admin, fetchImpl: never })).rejects.toMatchObject({ status: 400 });
    }
  });
  it("MED06 storage must be configured, a failed upload is reported, and only Super Admins may upload", async () => {
    const admin = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    const ok = await pic(100, 100);
    delete process.env.SUPABASE_URL;
    await expect(uploadEventImage({ buffer: ok, kind: "cover", actor: admin })).rejects.toMatchObject({ status: 503 });
    Object.assign(process.env, ENV);
    const fail = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
    await expect(uploadEventImage({ buffer: ok, kind: "cover", actor: admin, fetchImpl: fail })).rejects.toBeInstanceOf(HttpError);
    const editor = asSession((await makeAdmin("ADMIN")).admin);
    await expect(uploadEventImage({ buffer: ok, kind: "cover", actor: editor })).rejects.toMatchObject({ status: 403 });
  });
  it("MED07 the upload route needs a signed-in Super Admin, our own origin, a file and a known kind", async () => {
    const form = async (kind: string, buf?: Buffer) => { const f = new FormData(); if (buf) f.set("file", new File([new Uint8Array(buf)], "a.png", { type: "image/png" })); f.set("kind", kind); return f; };
    expect((await call(POST, { form: await form("cover", await pic(10, 10)) })).status).toBe(401);
    const { cookie } = await signedIn("SUPER_ADMIN");
    expect((await call(POST, { cookie, origin: "https://evil.test", form: await form("cover", await pic(10, 10)) })).status).toBe(403);
    expect((await call(POST, { cookie, form: await form("cover") })).status).toBe(400);
    expect((await call(POST, { cookie, form: await form("banner", await pic(10, 10)) })).status).toBe(400);
    const viewer = await signedIn("ADMIN");
    expect((await call(POST, { cookie: viewer.cookie, form: await form("cover", await pic(10, 10)) })).status).toBe(403);
  });
});
