import "server-only";
import { decrypt, encrypt } from "@/server/auth/crypto";
import type { Flash } from "./callback";

export const FLASH_COOKIE = "dos_flash";
export const FLASH_MAX_AGE_S = 120;
const KINDS = new Set(["not_enrolled", "invite_mismatch", "deactivated", "conflict", "chapter_not_started", "chapter_expired", "chapter_suspended"]);

/** The one-shot note is encrypted, so the person's email never sits in a readable cookie or in a URL. */
export const encodeFlash = (f: Flash): string => encrypt(JSON.stringify(f));

export function decodeFlash(raw: string | null | undefined): Flash | null {
  if (!raw || raw.length > 600) return null;
  try {
    const f = JSON.parse(decrypt(raw)) as Flash;
    return KINDS.has(f.kind) ? { kind: f.kind, email: typeof f.email === "string" ? f.email : null, at: typeof f.at === "string" ? f.at : undefined, chapter: typeof f.chapter === "string" ? f.chapter : undefined } : null;
  } catch {
    return null;
  }
}
