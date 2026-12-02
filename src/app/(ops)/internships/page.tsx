import { canEdit, requirePageAdmin } from "@/server/page-auth";
import { listPrograms } from "@/server/internships";
import { PageHeader } from "@/app/(app)/page-header";
import { ProgramsList } from "./programs-list";

export const metadata = { title: "Internships" };

export default async function InternshipsPage() {
  const admin = await requirePageAdmin();
  const programs = await listPrograms();
  return (
    <>
      <PageHeader title="Internships" subtitle="Programs, assignments and weekly reports. A report each week counts as internship attendance." />
      <ProgramsList programs={programs} editable={canEdit(admin)} />
    </>
  );
}
