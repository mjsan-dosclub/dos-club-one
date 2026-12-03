import { MASTER_LABELS, MASTER_TYPES } from "@/lib/validation/masters";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHeader } from "@/app/(app)/page-header";
import { MasterTabs } from "./tabs";

// Masters look and feel as the Skills ontology (the .m-skills scope gives the One buttons, tables and tabs).
export default async function MastersLayout({ children }: LayoutProps<"/masters">) {
  await requirePageAdmin();
  const tabs: [string, string][] = [...MASTER_TYPES.map((m): [string, string] => [`/masters/${m}`, MASTER_LABELS[m].plural]), ["/masters/degree-links", "Degree and department links"]];
  return (
    <div className="m-skills">
      <PageHeader title="Masters" subtitle="Lookup values used by student records. In-use values can't be deleted, only deactivated." />
      <div style={{ marginTop: 18 }}><MasterTabs tabs={tabs} /></div>
      <div className="m-skills-body">{children}</div>
    </div>
  );
}
