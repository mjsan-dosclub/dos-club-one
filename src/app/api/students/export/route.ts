import { z } from "zod";
import { selectionSchema, studentQuerySchema } from "@/lib/validation/student";
import { exportStudents } from "@/server/students";
import { canExport } from "@/server/page-auth";
import { ALL_ROLES, HttpError, readJson, withAuth } from "@/server/http";
import { todayInIndia } from "@/lib/chapter";

const columns = z.array(z.enum(["studentCode", "fullName", "email", "phone", "chapter", "degree", "department", "graduationYear", "status"])).max(9).optional();
const body = z.union([
  z.object({ selection: selectionSchema, columns }),
  z.object({ filter: studentQuerySchema.omit({ page: true, pageSize: true, sort: true, dir: true }), columns }),
]);

export const POST = withAuth(ALL_ROLES, async (ctx) => {
  if (!canExport(ctx.admin)) throw new HttpError(403, "You don't have export permission");
  const b = await readJson(ctx.req, body);
  const csv = await exportStudents("selection" in b ? b.selection : { mode: "query", filter: b.filter }, ctx.admin, ctx, b.columns);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="dos-students-${todayInIndia()}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
