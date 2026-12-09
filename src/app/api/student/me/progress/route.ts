import { withStudent } from "@/server/student/session";
import { json } from "@/server/http";
import { fridayProgressEnabled, getFridayProgress } from "@/server/friday-progress";

// The signed-in student's own 52 Fridays numbers. Not found while the feature is off (ONE_FF_FRIDAYS), so nothing shows before launch.
export const GET = withStudent(async (ctx) => {
  if (!fridayProgressEnabled()) return json({ error: "Not found" }, { status: 404 });
  return json(await getFridayProgress(ctx.student.userId), { headers: { "Cache-Control": "no-store" } });
});
