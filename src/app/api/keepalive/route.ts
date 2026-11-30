import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

// Keep-alive: Vercel Cron calls this daily so the Supabase project is never paused for inactivity.
// Vercel sends "Authorization: Bearer $CRON_SECRET" when CRON_SECRET is set in the project env.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, at: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
