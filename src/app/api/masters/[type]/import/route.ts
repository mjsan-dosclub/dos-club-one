import { readUploadedFile } from "@/server/upload/form-file";
import { isImportable, importMasters } from "@/server/upload/masters-import";
import { EDITORS, HttpError, json, withAuth } from "@/server/http";

export const POST = withAuth<{ type: string }>(EDITORS, async (ctx, p) => {
  if (!isImportable(p.type)) throw new HttpError(404, "This master has no bulk import");
  const file = await readUploadedFile(ctx.req);
  const dryRun = file.form.get("dryRun") !== "false";
  return json(await importMasters(p.type, file, dryRun, ctx.admin, ctx));
});
