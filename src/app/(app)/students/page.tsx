import { db } from "@/lib/db";
import { masterOptions } from "@/server/masters";
import { canExport, requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../(ops)/events/ui";
import { PageHeader } from "../page-header";
import { StudentsList } from "./students-list";
import { StudentsTableClient as StudentsTable } from "./students-table-client";

export const metadata = { title: "Students" };

export default async function StudentsPage() {
  const admin = await requirePageAdmin();
  const [options, me] = await Promise.all([masterOptions(), db.adminUser.findUnique({ where: { id: admin.id }, select: { tablePrefs: true } })]);
  const prefs = (me?.tablePrefs ?? {}) as { hiddenColumns?: string[]; pageSize?: number };
  // Super Admin: board 102. Admin and Viewer keep the older table.
  if (admin.role === "SUPER_ADMIN") {
    return (
      <>
        <PageHead title="Students" sub="Every student across all chapters. Students are added only through Chapters, so there is no Add student button." />
        <StudentsList options={options} initialHidden={(prefs.hiddenColumns ?? []).filter((k) => k !== "degree")} />
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Students"
        subtitle="DOS Club student master. Search, filter and manage member records."
      />
      <StudentsTable options={options} role={admin.role} canExport={canExport(admin)} initialHidden={prefs.hiddenColumns ?? ["degree"]} initialPageSize={prefs.pageSize} />
    </>
  );
}
