import "server-only";
import { SIGN_IN_PATHS, type CallbackResult } from "@/server/identity/callback";
import { describeActiveSession, readTakeoverTicket, resolveMemberSession } from "@/server/identity/session";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createHandoffCode } from "./handoff";

export const REMINDER_PURPOSE = "reminder";

// OQ-247 (owner: go with the proposal): the browser sign-in ends in a short status word the app understands, so the app shows M04 and M05 itself.
export type MobileStatus = "ok" | "first_time" | "other_device" | "not_enrolled" | "invite_mismatch" | "deactivated" | "conflict" | "chapter_not_started" | "chapter_expired" | "chapter_suspended" | "error";
export type MobileOutcome = { status: MobileStatus; code?: string; chapter?: string; at?: string; device?: string; lastActive?: string };

/** Turns what the web sign-in decided into what the app is told. No email address is ever put in the result (it ends up in a link). */
export async function mobileOutcome(r: CallbackResult, challenge: string, now = new Date()): Promise<MobileOutcome> {
  if (r.sessionToken) {
    const me = await resolveMemberSession(r.sessionToken, now);
    if (!me) return { status: "error" };
    return { status: r.redirect === SIGN_IN_PATHS.firstTime ? "first_time" : "ok", code: createHandoffCode(me.memberId, challenge, now) };
  }
  if (r.takeoverTicket) {
    const memberId = readTakeoverTicket(r.takeoverTicket, now);
    if (!memberId) return { status: "error" };
    const other = await describeActiveSession(memberId, now, "PHONE"); // "Chrome on Windows" and when it was last used, for M05
    return { status: "other_device", code: createHandoffCode(memberId, challenge, now), ...(other ? { device: other.device, lastActive: other.lastActiveAt.toISOString() } : {}) };
  }
  if (r.flash?.kind === "chapter_not_started" && r.flash.email) {
    // A code that can only save "Remind me by email" for this student; it can never open a session.
    const m = await db.member.findUnique({ where: { emailKey: normaliseEmail(r.flash.email) }, select: { id: true } });
    return { status: "chapter_not_started", ...(r.flash.chapter ? { chapter: r.flash.chapter } : {}), ...(r.flash.at ? { at: r.flash.at } : {}), ...(m ? { code: createHandoffCode(m.id, challenge, now, REMINDER_PURPOSE) } : {}) };
  }
  if (r.flash) return { status: r.flash.kind, ...(r.flash.chapter ? { chapter: r.flash.chapter } : {}), ...(r.flash.at ? { at: r.flash.at } : {}) };
  return { status: "error" };
}

export function outcomeQuery(o: MobileOutcome): string {
  const q = new URLSearchParams({ status: o.status });
  if (o.code) q.set("code", o.code);
  if (o.chapter) q.set("chapter", o.chapter);
  if (o.at) q.set("at", o.at);
  if (o.device) q.set("device", o.device);
  if (o.lastActive) q.set("last", o.lastActive);
  return q.toString();
}
