"use server";
import { requireMember } from "@/server/member-auth";
import { removeSubscription, saveSubscription } from "@/server/member-push";

export type PushResult = { ok: true } | { ok: false; error: string };

/** Save this browser for nudge notifications (the server validates it and checks the signed-in student). */
export async function enablePush(sub: { endpoint: string; p256dh: string; auth: string }): Promise<PushResult> {
  const me = await requireMember();
  try {
    await saveSubscription(me.memberId, sub);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not turn on notifications" };
  }
}

export async function disablePush(endpoint: string): Promise<PushResult> {
  const me = await requireMember();
  await removeSubscription(me.memberId, String(endpoint).slice(0, 2000));
  return { ok: true };
}
