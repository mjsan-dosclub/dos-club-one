import { pitchesCsv } from "@/server/pitches";
import { SUPER, withAuth } from "@/server/http";

// The pitches list (or the trash, with trash=true) as a CSV download, with the same filters as the screen.
export const GET = withAuth(SUPER, async (ctx) => {
  const { trash, ...query } = Object.fromEntries(new URL(ctx.req.url).searchParams);
  const csv = await pitchesCsv(ctx.admin, trash === "true" ? { status: "all", ...query } : query, { trash: trash === "true" });
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${trash === "true" ? "trashed-speaker-enquiries" : "speaker-enquiries"}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
