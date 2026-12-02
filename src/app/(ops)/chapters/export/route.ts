import { chaptersCsv } from "@/server/chapters";
import { SUPER, withAuth } from "@/server/http";

// The chapters list as a CSV download, with the same filters as the screen.
export const GET = withAuth(SUPER, async (ctx) => {
  const q = Object.fromEntries(new URL(ctx.req.url).searchParams) as { search?: string; status?: string; sort?: string };
  return new Response(await chaptersCsv(ctx.admin, q), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="chapters.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
