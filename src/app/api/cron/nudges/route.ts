import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { logError } from "@/lib/log";
import { sendDueAnnouncements } from "@/server/announcements";
import { notifyNewPitches, purgeReadNotifications } from "@/server/admin-notifications";
import { sendStartReminders } from "@/server/chapter-reminder";
import { purgeExpiredIdCards } from "@/server/claim-retention";
import { sendRenewalReminders } from "@/server/chapter-renewal-reminders";
import { sendFollowUpReminders } from "@/server/registration-mail";
import { pushNudges } from "@/server/member-push";
import { remindUnansweredRequests } from "@/server/team-alerts";

// Daily job (DC-076): refresh each subscribed student's nudges and send one browser push for the new ones; also emails students who asked to be told when their chapter starts (DC-087).
// Called by Vercel's daily cron with "Authorization: Bearer $CRON_SECRET". Refuses to run when CRON_SECRET is not set.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: "CRON_SECRET is not set" }, { status: 503 });
  if (!same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const announced = await sendDueAnnouncements();
    const pushed = await pushNudges();
    const reminders = await sendStartReminders();
    const renewals = await sendRenewalReminders().catch((e) => { logError("cron.renewals", e); return { sent: 0 }; });
    const cards = await purgeExpiredIdCards().catch((e) => { logError("cron.idcards", e); return { deleted: 0 }; }); // DC-162
    const followUps = await sendFollowUpReminders().catch((e) => { logError("cron.followups", e); return { sent: 0 }; }); // DC-244
    const teamReminders = await remindUnansweredRequests().catch((e) => { logError("cron.teamreminders", e); return 0; }); // DC-360
    // Super Admin notifications: notice new speaker pitches, then remove read ones older than each admin's setting (DC-105, DC-106).
    const pitches = await notifyNewPitches().catch((e) => { logError("cron.pitches", e); return { created: 0 }; });
    const purged = await purgeReadNotifications().catch((e) => { logError("cron.purge", e); return { deleted: 0 }; });
    return NextResponse.json({ ok: true, ...pushed, chapterReminders: reminders.sent, renewalReminders: renewals.sent, idCardsDeleted: cards.deleted, teamReminders, registrationFollowUps: followUps.sent, announcements: announced.sent, pitchNotices: pitches.created, purged: purged.deleted });
  } catch (e) {
    logError("cron.nudges", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
