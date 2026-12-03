// Picture rules for uploads (DC-041, DC-044). Shapes are OSF's: speaker or presenter photo is square, event banners are 16:9.
export const IMAGE_KINDS = {
  profile: { width: 800, height: 800 },
  cover: { width: 1600, height: 900 },
  past_cover: { width: 1600, height: 900 },
  // Hackathon banners downloaded on approval (DC-118): smaller than event covers, they are only card pictures.
  hackathon: { width: 1000, height: 563 },
} as const;
export type ImageKind = keyof typeof IMAGE_KINDS;
export const isImageKind = (v: unknown): v is ImageKind => typeof v === "string" && Object.hasOwn(IMAGE_KINDS, v);

/** The real type from the first bytes. Only JPEG, PNG and WebP are accepted; SVG and GIF are not. */
export function sniffImage(b: Buffer): "jpeg" | "png" | "webp" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length >= 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

/** Pixel size of a cropped area as it is uploaded: at most `maxSide` on the long side, same shape, at least 1 px. */
export function cropOutputSize(area: { width: number; height: number }, maxSide = 2000): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(area.width, area.height));
  return { width: Math.max(1, Math.round(area.width * scale)), height: Math.max(1, Math.round(area.height * scale)) };
}

/** A stored picture, the OSF way (OSF server/v2-data.js `photo`): an https link, or the picture itself as a base64 JPEG, PNG or WebP (about 2 MB at most). */
export const PHOTO_MAX_CHARS = 2_800_000;
export const isStoredPhoto = (u: string): boolean =>
  (/^https:\/\//i.test(u) && u.length <= 2000) || (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u) && u.length <= PHOTO_MAX_CHARS);
export const PHOTO_MESSAGE = "Use a picture from the upload, or a link starting with https://";
