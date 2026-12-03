import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { PHOTO_MAX_CHARS, sniffImage } from "@/lib/media";
import { logEvent } from "@/lib/log";
import { processImage } from "./media";

// Banner download on approval (DC-118). A scraped event points at a picture on someone else's server; we do not hotlink it (their server can
// vanish, block us or change it). On approval we fetch it once, shrink it and keep it in the row the OSF way (DC-116). Rejected and hidden
// events cost nothing. Failure never blocks approval: the link stays and the admin can upload a picture instead.
const MAX_DOWNLOAD = 5 * 1024 * 1024;
const TIMEOUT_MS = 6000;
const MAX_HOPS = 3;

const privateV4 = (a: string) => { const [x, y] = a.split(".").map(Number) as [number, number]; return x === 10 || x === 127 || x === 0 || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127) || x >= 224; };
export const isPrivateAddress = (a: string): boolean => {
  const v = a.toLowerCase();
  if (isIP(v) === 4) return privateV4(v);
  if (isIP(v) === 6) { const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v); return m ? privateV4(m[1]!) : v === "::1" || v === "::" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v); }
  return true;
};

type Deps = { fetchImpl?: typeof fetch; resolve?: (host: string) => Promise<string[]> };
const defaultResolve = async (host: string) => (await lookup(host, { all: true })).map((r) => r.address);

/** The picture at an https address as a shrunk WebP data address, or null when it cannot be fetched safely. Never throws. */
export async function downloadBanner(url: string, deps: Deps = {}): Promise<string | null> {
  const doFetch = deps.fetchImpl ?? fetch, resolve = deps.resolve ?? defaultResolve;
  try {
    let current = new URL(url);
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      if (current.protocol !== "https:" || current.username || current.password) return null;
      const addrs = isIP(current.hostname) ? [current.hostname] : await resolve(current.hostname);
      if (!addrs.length || addrs.some(isPrivateAddress)) return null; // never reach our own network
      const res = await doFetch(current, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: "image/webp,image/png,image/jpeg", "user-agent": "DOSClubOne-banner/1" } });
      if (res.status >= 300 && res.status < 400) { const to = res.headers.get("location"); if (!to) return null; current = new URL(to, current); continue; }
      if (!res.ok || !res.body) return null;
      const len = Number(res.headers.get("content-length") ?? 0);
      if (len > MAX_DOWNLOAD) return null;
      const chunks: Uint8Array[] = []; let total = 0;
      for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) { total += c.length; if (total > MAX_DOWNLOAD) return null; chunks.push(c); }
      const buf = Buffer.concat(chunks);
      if (!sniffImage(buf)) return null; // the real bytes decide, not the file name or the header
      const out = `data:image/webp;base64,${(await processImage(buf, "hackathon")).toString("base64")}`;
      return out.length <= PHOTO_MAX_CHARS ? out : null;
    }
    return null;
  } catch {
    logEvent("banner.download_failed"); // no address in the log: it can carry personal data
    return null;
  }
}
