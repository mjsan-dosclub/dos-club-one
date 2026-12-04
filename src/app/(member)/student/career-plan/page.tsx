import { roleOptions } from "@/server/ontology/queries";
import { getProfile, skillCatalog } from "@/server/profile";
import { requireStudentPage } from "@/server/student/session";
import { listSessions } from "@/server/student-sessions";
import { db } from "@/lib/db";
import { CareerPlan } from "./career-plan";

export const metadata = { title: "Career plan" };

export default async function CareerPlanPage() {
  const me = await requireStudentPage();
  const [profile, roles, catalog, levels, sessions] = await Promise.all([
    getProfile(me.studentId), roleOptions(), skillCatalog(), db.ontLevel.findMany({ orderBy: { n: "asc" }, select: { n: true, name: true } }),
    listSessions(me.userId).catch(() => []),
  ]);
  // Recommended sessions: the next two upcoming sessions (OQ-147: the board gives no rule).
  const next = sessions.filter((s) => s.upcoming).reverse().slice(0, 2).map((s) => ({ id: s.id, episode: s.episode_number, title: s.title }));
  return (
    <CareerPlan profile={profile} roles={roles} levels={levels} sessions={next} catalog={catalog.map((c) => ({ code: c.code, name: c.name, category: c.subcategory.category.name, description: c.description }))} />
  );
}
