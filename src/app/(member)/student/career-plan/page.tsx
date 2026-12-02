import { roleOptions } from "@/server/ontology/queries";
import { getProfile, skillCatalog } from "@/server/profile";
import { requireStudentPage } from "@/server/student/session";
import { CareerPlan } from "./career-plan";

export const metadata = { title: "Career plan" };

export default async function CareerPlanPage() {
  const me = await requireStudentPage();
  const [profile, roles, catalog] = await Promise.all([getProfile(me.studentId), roleOptions(), skillCatalog()]);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "1.25rem" }}>
      <CareerPlan profile={profile} roles={roles} catalog={catalog.map((c) => ({ code: c.code, name: c.name, category: c.subcategory.category.name, description: c.description }))} />
    </div>
  );
}
