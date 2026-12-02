import { seatsCsv } from "@/server/seats";
import { withAuth } from "@/server/http";

// The college admin's own seat list as a CSV download. Scoped to their chapter on the server.
export const GET = withAuth(["COLLEGE_ADMIN"], async (ctx) =>
  new Response(await seatsCsv(ctx.admin), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="students.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } }));
