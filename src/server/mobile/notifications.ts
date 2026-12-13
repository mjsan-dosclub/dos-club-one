import { dismissAllNudges, listAllNudges } from "@/server/nudges";

/** Board M13 (Notifications) for the phone: the same open nudges as the web page, newest first, and how many there are (the bell count). The web link of each nudge is left out; the phone has no page for it. */
export async function mobileNotifications(memberId: string) {
  const { open } = await listAllNudges(memberId);
  return { count: open.length, items: open.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, createdAt: n.createdAt })) };
}

/** Clear all (the web's action). */
export const clearNotifications = (memberId: string) => dismissAllNudges(memberId);
