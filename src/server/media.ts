import "server-only";
import sharp from "sharp";
import { IMAGE_KINDS, PHOTO_MAX_CHARS, sniffImage, type ImageKind } from "@/lib/media";
import { db } from "@/lib/db";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

// Media upload for events (DC-038, DC-041, DC-044, DC-116). The picture is checked by its real bytes, cropped from the centre to the kind's shape, shrunk (never enlarged) and saved as WebP. Metadata such as GPS is dropped.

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

/** Saves the picture the OSF way: the shrunk WebP is returned as a base64 data address and stored in the photo column itself (OSF serves it from there). No storage keys needed. */
export async function uploadEventImage(opts: { buffer: Buffer; kind: ImageKind; actor: SessionAdmin; ip?: string; userAgent?: string | null }): Promise<{ url: string }> {
  if (opts.actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can upload event pictures");
  const webp = await processImage(opts.buffer, opts.kind);
  const url = `data:image/webp;base64,${webp.toString("base64")}`;
  if (url.length > PHOTO_MAX_CHARS) throw new HttpError(400, "That picture is too large even after shrinking. Try a smaller one.");
  await audit(db, { actorId: opts.actor.id, action: "media.upload", entity: "event_media", entityId: opts.kind, ip: opts.ip, userAgent: opts.userAgent });
  return { url };
}
