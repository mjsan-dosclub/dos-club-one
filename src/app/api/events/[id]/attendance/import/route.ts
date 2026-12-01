import { hit } from "@/server/auth/rate-limit";
import { importAttendance } from "@/server/event-attendance";
import { HttpError, json, SUPER, withAuth } from "@/server/http";
import { readUploadedFile } from "@/server/upload/form-file";

// Past attendance report as a CSV (Zoom, Google Meet or Teams). Super Admin only, 4 MB cap (Vercel request limit 4.5 MB).
export const POST = withAuth<{ id: string }>(SUPER, async (ctx, { id }) => {
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) throw new HttpError(404, "Episode not found.");
  if (!(await hit(`att-import:${ctx.admin.id}`, 30, 10 * 60_000))) throw new HttpError(429, "Too many imports. Wait a few minutes.");
  const file = await readUploadedFile(ctx.req);
  if (!/\.csv$/i.test(file.name)) throw new HttpError(400, "Choose a .csv file.");
  const f = file.form;
  await importAttendance(Number(id), {
    csv: file.buffer.toString("utf8"), meeting_uuid: String(f.get("meeting_uuid") ?? ""), threshold_minutes: f.get("threshold_minutes") ?? undefined,
    report_complete: f.get("report_complete") === "on" || f.get("report_complete") === "true", provider: f.get("provider") ?? undefined,
  }, ctx.admin, { ip: ctx.ip, userAgent: ctx.userAgent });
  return json({ ok: true }, { status: 201 });
});
