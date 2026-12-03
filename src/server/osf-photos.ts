import "server-only";
import { OSF_API_ORIGIN } from "@/lib/speaker-photo";

// Speaker pictures kept by the OSF server (DC-089, DC-092). The One database may not hold a usable address for them, so the OSF speaker list says which speakers have a picture.
let memo: { at: number; map: Map<number, string> } | null = null;
const TTL_MS = 10 * 60_000;

/** speaker id → picture path on the OSF server, or null when the list cannot be read right now (slow or asleep). Never throws. */
export async function osfSpeakerPhotos(now = Date.now()): Promise<Map<number, string> | null> {
  if (process.env.VITEST) return null; // tests never call the network
  if (memo && now - memo.at < TTL_MS) return memo.map;
  try {
    const res = await fetch(`${OSF_API_ORIGIN}/api/speakers`, { signal: AbortSignal.timeout(4000), headers: { accept: "application/json" } });
    if (!res.ok) return memo?.map ?? null;
    const body = (await res.json()) as { speakers?: { id?: unknown; photo_url?: unknown }[] };
    const map = new Map<number, string>();
    for (const s of body.speakers ?? []) if (typeof s.id === "number" && typeof s.photo_url === "string" && s.photo_url) map.set(s.id, s.photo_url);
    memo = { at: now, map };
    return map;
  } catch {
    return memo?.map ?? null;
  }
}
