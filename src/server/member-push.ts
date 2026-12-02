import "server-only";
import { db } from "@/lib/db";
import { memberPushSchema } from "@/lib/validation/member-push";
import { HttpError } from "./http";
import { ensureNudges } from "./nudges";
import { defaultSender, type PushSender } from "./push";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";

// Browser push for student nudges (DC-076). A student turns it on from Home; a daily job sends one push per student that sums up new nudges.
// Outside the live site only the addresses on the test list receive anything (the same list as invite emails, DC-061).

export async function saveSubscription(memberId: string, raw: unknown): Promise<void> {
  const p = memberPushSchema.safeParse(raw);
  if (!p.success) throw new HttpError(400, p.error.issues[0]?.message ?? "Invalid subscription");
  const m = await db.member.findUnique({ where: { id: memberId }, select: { status: true } });
  if (!m || m.status === "DEACTIVATED") throw new HttpError(403, "Not allowed");
  // The endpoint is unique to one browser; if this browser was used by another student, it now belongs to this one.
  await db.memberPushSubscription.upsert({ where: { endpoint: p.data.endpoint }, create: { memberId, ...p.data }, update: { memberId, p256dh: p.data.p256dh, auth: p.data.auth } });
}

export async function removeSubscription(memberId: string, endpoint: string): Promise<void> {
  await db.memberPushSubscription.deleteMany({ where: { memberId, endpoint } });
}

export async function hasSubscription(memberId: string): Promise<boolean> {
  return (await db.memberPushSubscription.count({ where: { memberId } })) > 0;
}

export type NudgePushDeps = { send?: PushSender; flags?: RuntimeFlags; now?: number };

/** For every student with a subscribed browser: refresh their nudges, then send one push for nudges not pushed before. */
export async function pushNudges(deps: NudgePushDeps = {}): Promise<{ students: number; sent: number; removed: number }> {
  const flags = deps.flags ?? runtimeFlags();
  const now = deps.now ?? Date.now();
  const members = await db.member.findMany({
    where: { status: { not: "DEACTIVATED" }, registeredAt: { not: null }, pushSubscriptions: { some: {} } },
    select: { id: true, email: true, pushSubscriptions: true },
  });
  let sent = 0, removed = 0, students = 0;
  let send = deps.send;
  for (const m of members) {
    if (!zoomMayRegister(flags, { email: m.email, isTest: false })) continue;
    await ensureNudges(m.id, now).catch(() => undefined);
    const fresh = await db.nudge.findMany({ where: { memberId: m.id, dismissedAt: null, pushedAt: null, kind: { not: "TARGET_ROLE" } }, orderBy: { createdAt: "desc" } });
    if (fresh.length === 0) continue;
    students++;
    send ??= await defaultSender();
    const first = fresh[0]!;
    const payload = JSON.stringify({ title: first.title, body: fresh.length > 1 ? `${first.body} (${fresh.length - 1} more on Home)` : first.body, url: fresh.length > 1 ? "/home" : first.href, tag: "nudges" });
    let reached = 0;
    for (const s of m.pushSubscriptions) {
      try { await send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, payload); reached++; }
      catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 410 || code === 404) { await db.memberPushSubscription.delete({ where: { id: s.id } }).catch(() => undefined); removed++; }
      }
    }
    // Mark them pushed only when at least one browser got it, so a failing push service is retried tomorrow.
    if (reached > 0) { await db.nudge.updateMany({ where: { id: { in: fresh.map((f) => f.id) } }, data: { pushedAt: new Date(now) } }); sent++; }
  }
  return { students, sent, removed };
}
