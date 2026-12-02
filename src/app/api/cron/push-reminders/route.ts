import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { logError } from "@/lib/log";
import { processEpisodeReminders } from "@/server/push";

// Automated pushes (DC-059): 30 minutes before a session and when it starts. Vercel's free plan cannot run this every minute, so an external scheduler
// calls it each minute on Fridays with "Authorization: Bearer $CRON_SECRET". Each notice is claimed before sending, so overlapping calls never double-send.
// ?grace=N (0 to 10) widens the late edge for a scheduler that runs less often. Refuses to run when CRON_SECRET is not set.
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
  const raw = request.nextUrl.searchParams.get("grace") ?? "0";
  if (!/^\d{1,2}$/.test(raw) || Number(raw) > 10) return NextResponse.json({ ok: false, error: "grace must be a whole number from 0 to 10" }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await processEpisodeReminders(Date.now(), Number(raw))) });
  } catch (e) {
    logError("cron.push-reminders", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
