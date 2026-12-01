import "server-only";
import { db } from "@/lib/db";
import { sha256Hex } from "@/server/auth/crypto";

/** "m*****r@gmail.com": first and last letter of the part before @, never the full address. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  const local = at > 0 ? email.slice(0, at) : email;
  const domain = at > 0 ? email.slice(at) : "";
  return local.length <= 2 ? `${local[0] ?? ""}*${domain}` : `${local[0]}*****${local.at(-1)}${domain}`;
}

/** What the invite page may show for a token: masked email and college. Used, expired and unknown tokens show nothing. */
export async function getInvitePreview(token: string | null | undefined, now = new Date()): Promise<{ maskedEmail: string; college: string | null } | null> {
  if (!token || token.length > 200) return null;
  const inv = await db.invite.findUnique({ where: { tokenHash: sha256Hex(token) }, include: { member: { select: { email: true, college: true, status: true, chapter: { select: { name: true, kind: true } } } } } });
  if (!inv || inv.usedAt || inv.expiresAt <= now || inv.member.status === "DEACTIVATED") return null;
  const chapter = inv.member.chapter?.kind === "COLLEGE" ? inv.member.chapter.name : null;
  return { maskedEmail: maskEmail(inv.member.email), college: chapter ?? inv.member.college };
}
