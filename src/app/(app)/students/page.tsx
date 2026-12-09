import { db } from "@/lib/db";
import { masterOptions } from "@/server/masters";
import { canExport, requirePageAdmin } from "@/server/page-auth";
import { membersWithoutStudent } from "@/server/members-without-student";
import { dayText, PageHead } from "../../(ops)/events/ui";
import { PageHeader } from "../page-header";
import { SendReminders } from "./send-reminders";
import { StudentsList } from "./students-list";
import { StudentsTableClient as StudentsTable } from "./students-table-client";

export const metadata = { title: "Students" };

export default async function StudentsPage() {
  const admin = await requirePageAdmin();
  const [options, me] = await Promise.all([masterOptions(), db.adminUser.findUnique({ where: { id: admin.id }, select: { tablePrefs: true } })]);
  const prefs = (me?.tablePrefs ?? {}) as { hiddenColumns?: string[]; pageSize?: number };
  // Super Admin: board 102. Admin and Viewer keep the older table.
  if (admin.role === "SUPER_ADMIN") {
    const waiting = await membersWithoutStudent();
    return (
      <>
        <PageHead title="Students" sub="Every student across all chapters. Students are added only through Chapters, so there is no Add student button." />
        <StudentsList options={options} initialHidden={(prefs.hiddenColumns ?? []).filter((k) => k !== "degree")} />
        <section className="mws-sec" aria-labelledby="mws-h" data-testid="members-without-student">
          <h2 id="mws-h" className="m-sec-t">Members not on this list yet ({waiting.length})</h2>
          <p className="one-sub">These members are counted on Chapters. A student appears above once they finish registration.</p>
          <SendReminders eligible={waiting.filter((m) => m.reminderDue).length} />
          {waiting.length === 0 ? <p className="one-sub">Every member is on the list.</p> : (
            <div className="ops-table">
              <div className="ops-row ops-head mws-row"><div>Email</div><div>Name</div><div>Chapter</div><div>Why not listed</div><div>Joined</div></div>
              {waiting.map((m) => (
                <div key={m.id} className="ops-row mws-row"><div>{m.email}</div><div>{m.name}</div><div>{m.chapter}</div><div>{m.reason}</div><div>{dayText(m.joinedOn)}</div></div>
              ))}
            </div>
          )}
        </section>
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
