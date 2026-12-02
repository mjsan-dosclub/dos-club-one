import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { logError } from "@/lib/log";
import { runAttendanceJob } from "@/server/event-attendance";

// Friday night job (DC-034, DC-046): Vercel Cron calls this on Fridays. It works only from 8:45 PM India time and does nothing otherwise.
// Vercel sends "Authorization: Bearer $CRON_SECRET". Unlike the keep-alive, this route refuses to run when CRON_SECRET is not set, because it writes data and calls Zoom.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: "CRON_SECRET is not set" }, { status: 503 });
  if (!same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, ...(await runAttendanceJob()) });
  } catch (e) {
    logError("cron.attendance", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
