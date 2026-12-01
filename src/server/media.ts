import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { IMAGE_KINDS, sniffImage, type ImageKind } from "@/lib/media";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

// Media upload for events (DC-038, DC-041, DC-044). The picture is checked by its real bytes, cropped from the centre to the kind's
// shape, shrunk (never enlarged) and saved as WebP in the public Supabase bucket `event-media`. Metadata such as GPS is dropped.
const BUCKET = "event-media";

/** Crop and shrink. Throws 400 when the bytes are not a picture we accept or cannot be decoded. */
export async function processImage(input: Buffer, kind: ImageKind): Promise<Buffer> {
  if (!sniffImage(input)) throw new HttpError(400, "Use a JPG, PNG or WebP picture.");
  const { width, height } = IMAGE_KINDS[kind];
  try {
    // Apply the camera's rotation first so the size we measure is the size people see.
    const upright = await sharp(input, { limitInputPixels: 50_000_000 }).rotate().toBuffer();
    const meta = await sharp(upright).metadata();
    if (!meta.width || !meta.height) throw new Error("no size");
    // The largest centred rectangle of the right shape, then shrink to the target width if it is bigger (never enlarge).
    const aspect = width / height;
    let cw = meta.width, ch = Math.round(cw / aspect);
    if (ch > meta.height) { ch = meta.height; cw = Math.round(ch * aspect); }
    const left = Math.floor((meta.width - cw) / 2), top = Math.floor((meta.height - ch) / 2);
    return await sharp(upright)
      .extract({ left, top, width: cw, height: ch })
      .resize({ width: Math.min(width, cw) })
      .webp({ quality: 80 })
      .toBuffer();
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "That picture could not be read. Try another file.");
  }
}

export async function uploadEventImage(opts: { buffer: Buffer; kind: ImageKind; actor: SessionAdmin; fetchImpl?: typeof fetch; ip?: string; userAgent?: string | null }): Promise<{ url: string }> {
  if (opts.actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can upload event pictures");
  const base = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new HttpError(503, "Picture storage is not set up yet. Ask the owner to add the storage keys.");
  const webp = await processImage(opts.buffer, opts.kind);
  const path = `events/${opts.kind}-${randomUUID()}.webp`;
  const res = await (opts.fetchImpl ?? fetch)(`${base}/storage/v1/object/${BUCKET}/${path}`, {
    method: "POST",
    // New secret keys (sb_secret_...) are not JWTs and go in apikey only; the old service_role key is a JWT and may also go in Authorization (Supabase docs).
    headers: { apikey: key, ...(/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key) ? { Authorization: `Bearer ${key}` } : {}), "Content-Type": "image/webp" },
    body: new Uint8Array(webp),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    logError("media.upload", new Error(`Supabase Storage answered HTTP ${res.status}`)); // status only: never the key, the file or a person's details
    throw new HttpError(502, "The picture could not be saved. Please try again.");
  }
  await audit(db, { actorId: opts.actor.id, action: "media.upload", entity: "event_media", entityId: path, ip: opts.ip, userAgent: opts.userAgent });
  return { url: `${base}/storage/v1/object/public/${BUCKET}/${path}` };
}
