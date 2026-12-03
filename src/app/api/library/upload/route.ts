import { hit } from "@/server/auth/rate-limit";
import { HttpError, json, SUPER, withAuth } from "@/server/http";
import { addLibraryFiles } from "@/server/library";

// Member library files (DC-096). Super Admin only; one request is capped at 4 MB by Vercel, so files go up one at a time.
export const POST = withAuth(SUPER, async (ctx) => {
  if (!(await hit(`library:${ctx.admin.id}`, 60, 10 * 60_000))) throw new HttpError(429, "Too many uploads. Wait a few minutes.");
  const len = Number(ctx.req.headers.get("content-length") ?? 0);
  if (len > 4 * 1024 * 1024 + 64 * 1024) throw new HttpError(413, "File is larger than 4 MB");
  let form: FormData;
  try {
    form = await ctx.req.formData();
  } catch {
    throw new HttpError(400, "Expected a file upload");
  }
  const files = await Promise.all(form.getAll("file").filter((f): f is File => f instanceof File).map(async (f) => ({ name: f.name, type: f.type, buffer: Buffer.from(await f.arrayBuffer()) })));
  const raw = Object.fromEntries([...form.entries()].filter(([k]) => k !== "file"));
  return json(await addLibraryFiles(ctx.admin, raw, files, { ip: ctx.ip, userAgent: ctx.userAgent }), { status: 201 });
});
