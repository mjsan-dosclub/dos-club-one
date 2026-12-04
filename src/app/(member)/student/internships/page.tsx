import { studentPrograms } from "@/server/internships";
import { ACCEPT_ATTR, REPORT_MAX_BYTES } from "@/server/report-file";
import { requireStudentPage } from "@/server/student/session";
import { MyInternships } from "./my-internships";

export const metadata = { title: "My internships" };

export default async function StudentInternshipsPage() {
  const me = await requireStudentPage();
  const programs = await studentPrograms(me.studentId);
  return (
    <MyInternships programs={programs} accept={ACCEPT_ATTR} maxMb={REPORT_MAX_BYTES / 1024 / 1024} />
  );
}
