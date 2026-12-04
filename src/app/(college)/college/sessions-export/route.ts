import { collegeSessionsCsv } from "@/server/college-sessions";
import { withAuth } from "@/server/http";

// The college admin's session counts as a CSV. Scoped to their own students on the server, logged, watermarked.
export const GET = withAuth(["COLLEGE_ADMIN"], async (ctx) =>
  new Response(await collegeSessionsCsv(ctx.admin, { ip: ctx.ip, userAgent: ctx.userAgent }, new Date(), { pastOnly: new URL(ctx.req.url).searchParams.get("past") === "1" }), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="college-sessions.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } }));
