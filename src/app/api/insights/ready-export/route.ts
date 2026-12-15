import { z } from "zod";
import { readyListCsv } from "@/server/insights";
import { canExport } from "@/server/page-auth";
import { ALL_ROLES, HttpError, readJson, withAuth } from "@/server/http";
import { todayInIndia } from "@/lib/chapter";

const body = z.object({ chapterId: z.string().min(1).max(64).optional(), roleId: z.string().uuid().optional(), level: z.enum(["ready", "nearly"]).optional() });

export const POST = withAuth(ALL_ROLES, async (ctx) => {
  if (!canExport(ctx.admin)) throw new HttpError(403, "You don't have export permission");
  const csv = await readyListCsv(await readJson(ctx.req, body), ctx.admin, ctx);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="dos-ready-for-role-${todayInIndia()}.csv"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
