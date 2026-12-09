import { withStudent } from "@/server/student/session";
import { json } from "@/server/http";
import { fridayProgressEnabled, getFridayProgress } from "@/server/friday-progress";
import { syncBadges } from "@/server/badges";

// The signed-in student's own 52 Fridays numbers. Not found while the feature is off (ONE_FF_FRIDAYS), so nothing shows before launch.
export const GET = withStudent(async (ctx) => {
  if (!fridayProgressEnabled()) return json({ error: "Not found" }, { status: 404 });
  const p = await getFridayProgress(ctx.student.userId);
  const badges = (await syncBadges(ctx.student.userId, p)).map((b) => ({ key: b.key, name: b.name, group: b.group, earned: b.earned, earnedAt: b.earnedAt, progress: b.progress }));
  return json({ ...p, badges }, { headers: { "Cache-Control": "no-store" } });
});
