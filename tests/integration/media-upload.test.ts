import { describe, it, expect, beforeEach } from "vitest";
import sharp from "sharp";
import { makeAdmin, resetData, call, signedIn } from "../helpers";
import { processImage, uploadEventImage } from "@/server/media";
import { isStoredPhoto } from "@/lib/media";
import { db } from "@/lib/db";
import { POST } from "@/app/api/events/media/route";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const pic = (w: number, h: number, format: "png" | "jpeg" = "png") => sharp({ create: { width: w, height: h, channels: 3, background: { r: 20, g: 120, b: 60 } } })[format]().toBuffer();

beforeEach(async () => { await resetData(); });

describe("media processing and upload", () => {
  it("MED03 a big picture is cropped from the centre to the kind's shape and saved as WebP, never enlarged", async () => {
    const out = await processImage(await pic(3000, 2000, "jpeg"), "cover");
    const m = await sharp(out).metadata();
    expect([m.format, m.width, m.height]).toEqual(["webp", 1600, 900]);
    const sq = await sharp(await processImage(await pic(1000, 600), "profile")).metadata();
    expect([sq.width, sq.height]).toEqual([600, 600]); // smaller than 800: cropped square, not enlarged
  });
  it("MED04 upload returns the shrunk WebP as a base64 data address (the OSF way, no storage keys) and audits it", async () => {
    const admin = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    const r = await uploadEventImage({ buffer: await pic(1200, 1200), kind: "profile", actor: admin });
    expect(r.url).toMatch(/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/);
    expect(isStoredPhoto(r.url)).toBe(true);
    const bytes = Buffer.from(r.url.split(",")[1]!, "base64");
    expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", width: 800, height: 800 });
    expect(await db.auditLog.count({ where: { action: "media.upload" } })).toBe(1);
  });
  it("MED09 the stored-picture rule matches OSF: https link, or a base64 JPEG, PNG or WebP under about 2 MB", () => {
    expect(isStoredPhoto("https://x.example.test/a.webp")).toBe(true);
    expect(isStoredPhoto("data:image/png;base64,AAAA")).toBe(true);
    expect(isStoredPhoto("data:image/svg+xml;base64,AAAA")).toBe(false);
    expect(isStoredPhoto("http://x.example.test/a.webp")).toBe(false);
    expect(isStoredPhoto(`data:image/jpeg;base64,${"A".repeat(2_800_000)}`)).toBe(false);
  });
  it("MED05 wrong types are refused: SVG, GIF, text pretending to be an image, and files that cannot be decoded", async () => {
    const admin = asSession((await makeAdmin("SUPER_ADMIN")).admin);
    for (const bad of [Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), Buffer.from("GIF89a....."), Buffer.from("hello world"), Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(50, 1)])]) {
      await expect(uploadEventImage({ buffer: bad, kind: "cover", actor: admin })).rejects.toMatchObject({ status: 400 });
    }
  });
  it("MED06 only Super Admins may upload", async () => {
    const ok = await pic(100, 100);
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
