import { attendanceCsv } from "@/server/event-attendance";
import { HttpError, SUPER, withAuth } from "@/server/http";

// Filtered attendance as a CSV download (formula cells neutralised).
export const GET = withAuth<{ id: string }>(SUPER, async (ctx, { id }) => {
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) throw new HttpError(404, "Episode not found.");
  const q = Object.fromEntries(new URL(ctx.req.url).searchParams);
  const csv = await attendanceCsv(Number(id), q, ctx.admin);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="episode-${id}-attendance.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
