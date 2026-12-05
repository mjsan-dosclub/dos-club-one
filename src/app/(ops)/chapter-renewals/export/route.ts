import { SUPER, withAuth } from "@/server/http";
import { chapterRenewalsCsv } from "@/server/chapter-renewals";

// The renewals list as a CSV download, with the same filters as the screen.
export const GET = withAuth(SUPER, async (ctx) => {
  const csv = await chapterRenewalsCsv(ctx.admin, Object.fromEntries(new URL(ctx.req.url).searchParams));
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="chapter-renewals.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
