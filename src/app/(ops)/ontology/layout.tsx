import { canEdit, requirePageAdmin } from "@/server/page-auth";
import { PageHeader } from "@/app/(app)/page-header";
import { OntologyTabs } from "./tabs";

export default async function OntologyLayout({ children }: LayoutProps<"/ontology">) {
  const admin = await requirePageAdmin();
  return (
    <div className="m-skills">
      <PageHeader title="Skills ontology" subtitle={canEdit(admin) ? "DOS Club's ICT skills framework for Indian job-market roles. Use Manage to keep it current." : "DOS Club's ICT skills framework for Indian job-market roles."} />
      <div style={{ marginTop: 18 }}><OntologyTabs canManage={canEdit(admin)} /></div>
      <div className="m-skills-body">{children}</div>
    </div>
  );
}
