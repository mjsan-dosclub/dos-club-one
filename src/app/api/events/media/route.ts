import { hit } from "@/server/auth/rate-limit";
import { HttpError, json, SUPER, withAuth } from "@/server/http";
import { isImageKind } from "@/lib/media";
import { uploadEventImage } from "@/server/media";
import { readUploadedFile } from "@/server/upload/form-file";

// Event pictures (DC-044). Super Admin only. The request is capped at 4 MB, under Vercel's 4.5 MB limit; the browser shrinks the picture first.
export const POST = withAuth(SUPER, async (ctx) => {
  if (!(await hit(`media:${ctx.admin.id}`, 60, 10 * 60_000))) throw new HttpError(429, "Too many uploads. Wait a few minutes.");
  const file = await readUploadedFile(ctx.req);
  const kind = file.form.get("kind");
  if (!isImageKind(kind)) throw new HttpError(400, "Choose what the picture is for.");
  return json(await uploadEventImage({ buffer: file.buffer, kind, actor: ctx.admin, ip: ctx.ip, userAgent: ctx.userAgent }), { status: 201 });
});
