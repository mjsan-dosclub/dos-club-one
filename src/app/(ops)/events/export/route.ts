import { eventsCsv } from "@/server/events";
import { SUPER, withAuth } from "@/server/http";

// The events list as a CSV download, with the same filters as the screen (Events, Past events, Archived).
export const GET = withAuth(SUPER, async (ctx) => {
  const csv = await eventsCsv(Object.fromEntries(new URL(ctx.req.url).searchParams), ctx.admin);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="events.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
