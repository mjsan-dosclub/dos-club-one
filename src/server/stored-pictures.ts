import "server-only";
import { db } from "@/lib/db";

// DC-363: lists need to know only whether a picture is stored in the row, or which link it has. Neither query reads the stored picture itself:
// the database filters on it and sends back ids (stored) or the link (short). `STORED` stands for "ask the picture route".
export const STORED = "data:image/";
const stored = { startsWith: "data:image/", mode: "insensitive" as const };

export async function speakerPictures(ids?: number[]): Promise<Map<number, string>> {
  const only = ids ? { id: { in: ids } } : {};
  const [inRow, links] = await Promise.all([
    db.osfSpeakers.findMany({ where: { ...only, photo_url: stored }, select: { id: true } }),
    db.osfSpeakers.findMany({ where: { ...only, NOT: { photo_url: stored } }, select: { id: true, photo_url: true } }),
  ]);
  return new Map<number, string>([...inRow.map((r) => [r.id, STORED] as const), ...links.flatMap((r) => (r.photo_url ? [[r.id, r.photo_url] as const] : []))]);
}

export async function bannerPictures(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const [inRow, links] = await Promise.all([
    db.hackathonEvent.findMany({ where: { id: { in: ids }, bannerUrl: stored }, select: { id: true } }),
    db.hackathonEvent.findMany({ where: { id: { in: ids }, NOT: { bannerUrl: stored } }, select: { id: true, bannerUrl: true } }),
  ]);
  return new Map<string, string>([...inRow.map((r) => [r.id, STORED] as const), ...links.flatMap((r) => (r.bannerUrl ? [[r.id, r.bannerUrl] as const] : []))]);
}

/** Adds the light `bannerUrl` back onto rows that were read without it. */
export async function withBanners<T extends { id: string }>(rows: T[]): Promise<(T & { bannerUrl: string | null })[]> {
  const m = await bannerPictures(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, bannerUrl: m.get(r.id) ?? null }));
}
