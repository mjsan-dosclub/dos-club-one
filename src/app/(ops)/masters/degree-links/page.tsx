import { listDegreeLinks } from "@/server/degree-links";
import { requirePageAdmin } from "@/server/page-auth";
import { DegreeCard } from "./degree-card";

export const metadata = { title: "Degree and department links" };

// Which departments each degree offers in the student profile (DC-075, DC-091).
export default async function DegreeLinksPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { degrees, departments } = await listDegreeLinks(me);
  return (
    <>
      <p className="one-muted" style={{ margin: "16px 0" }}>Choose the departments a student can pick for each degree. A degree with none chosen offers every department.</p>
      {degrees.length === 0 ? <p className="one-card">No degrees yet. Add them under Degrees first.</p> : (
        <div style={{ display: "grid", gap: 16 }}>{degrees.map((d) => <DegreeCard key={d.id} degree={d} departments={departments} />)}</div>
      )}
    </>
  );
}
