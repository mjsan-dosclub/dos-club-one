import "server-only";
import { z } from "zod";
import { ensureStudentForMember } from "@/server/member-student";
import { HttpError } from "@/server/http";
import { submitReport } from "@/server/internships";
import { REPORT_MAX_BYTES } from "@/server/report-file";

type Meta = { userAgent?: string | null };

/** A weekly report sent from the phone (DC-327): the same checks, audit row and saving as the website's upload. */
export async function mobileSubmitReport(memberId: string, assignmentId: string, form: FormData | null, meta: Meta) {
  if (!z.string().uuid().safeParse(assignmentId).success) throw new HttpError(404, "Internship not found");
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose a file to upload");
  if (file.size > REPORT_MAX_BYTES) throw new HttpError(413, "Report must be 4 MB or smaller");
  const studentId = await ensureStudentForMember(memberId);
  return submitReport(
    studentId,
    assignmentId,
    { weekNo: Number(form!.get("weekNo")), note: String(form!.get("note") ?? ""), file: { name: file.name, buffer: Buffer.from(await file.arrayBuffer()) } },
    `student:${memberId}`,
    meta,
  );
}
