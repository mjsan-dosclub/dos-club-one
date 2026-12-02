import { SUPER, withAuth } from "@/server/http";
import { tipsCsv } from "@/server/tips";

// The tips list as a CSV download, with the same filters as the screen.
export const GET = withAuth(SUPER, async (ctx) => {
  const csv = await tipsCsv(ctx.admin, Object.fromEntries(new URL(ctx.req.url).searchParams));
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="tips.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
