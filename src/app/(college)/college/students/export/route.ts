import { collegeStudentsCsv } from "@/server/college-students";
import { withAuth } from "@/server/http";

// The college admin's own student list as a CSV: the filtered list, or the chosen ids. Scoped to their chapter on the server, logged, watermarked.
export const GET = withAuth(["COLLEGE_ADMIN"], async (ctx) => {
  const u = new URL(ctx.req.url);
  const status = u.searchParams.get("status") ?? undefined;
  const ids = u.searchParams.get("ids")?.split(",").filter(Boolean);
  const csv = await collegeStudentsCsv(
    ctx.admin,
    { q: u.searchParams.get("q") ?? undefined, status: status as "active" | undefined, flag: u.searchParams.get("flag") === "1" || undefined },
    ids,
    { ip: ctx.ip, userAgent: ctx.userAgent },
  );
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="college-students.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
