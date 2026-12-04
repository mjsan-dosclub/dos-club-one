import { collegeSessionCsv } from "@/server/college-sessions";
import { HttpError, withAuth } from "@/server/http";

// One session's per-student list as a CSV. Scoped to the admin's own students, logged, watermarked.
export const GET = withAuth<{ id: string }>(["COLLEGE_ADMIN"], async (ctx, { id }) => {
  const n = Number(id);
  if (!Number.isInteger(n)) throw new HttpError(404, "Session not found");
  return new Response(await collegeSessionCsv(ctx.admin, n, { ip: ctx.ip, userAgent: ctx.userAgent }), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="college-session-${n}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
