import Link from "next/link";
import { MASTER_LABELS, MASTER_TYPES } from "@/lib/validation/masters";
import { listDegreeLinks } from "@/server/degree-links";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHeader } from "@/app/(app)/page-header";
import { DegreeCard } from "./degree-card";

export const metadata = { title: "Degree and department links" };

// Which departments each degree offers in the student profile (DC-075, DC-091).
export default async function DegreeLinksPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { degrees, departments } = await listDegreeLinks(me);
  return (
    <>
      <PageHeader title="Masters" subtitle="Lookup values used by student records. In-use values can't be deleted, only deactivated." />
      <nav className="tabs glass" style={{ padding: "0.4rem", borderRadius: "var(--r-pill)" }} aria-label="Master tables">
        {MASTER_TYPES.map((m) => <Link key={m} href={`/masters/${m}`} className="tab">{MASTER_LABELS[m].plural}</Link>)}
        <Link href="/masters/degree-links" className="tab" aria-current="page">Degree and department links</Link>
      </nav>
      <p className="one-muted" style={{ margin: "16px 0" }}>Choose the departments a student can pick for each degree. A degree with none chosen offers every department.</p>
      {degrees.length === 0 ? <p className="one-card">No degrees yet. Add them under Degrees first.</p> : (
        <div style={{ display: "grid", gap: 16 }}>{degrees.map((d) => <DegreeCard key={d.id} degree={d} departments={departments} />)}</div>
      )}
    </>
  );
}
