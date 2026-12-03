import { isImportable, masterTemplateCsv } from "@/server/upload/masters-import";
import { EDITORS, HttpError, withAuth } from "@/server/http";

export const GET = withAuth<{ type: string }>(EDITORS, async (_ctx, p) => {
  if (!isImportable(p.type)) throw new HttpError(404, "This master has no bulk import");
  return new Response(masterTemplateCsv(p.type), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${p.type}-template.csv"`, "Cache-Control": "no-store" },
  });
});
