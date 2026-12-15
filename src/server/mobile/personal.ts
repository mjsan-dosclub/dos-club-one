import "server-only";
import { GENDER_LABELS, GENDERS } from "@/lib/validation/student";
import { ensureStudentForMember } from "@/server/member-student";
import { getProfile } from "@/server/profile";
import { updatePersonal } from "@/server/profile-sections";

type Meta = { userAgent?: string | null };

/** Personal details on the phone (DC-319): the fields the student can change, and the records DOS Club keeps (shown, not editable). */
export async function mobilePersonal(memberId: string) {
  const p = await getProfile(await ensureStudentForMember(memberId));
  return {
    genders: GENDERS.map((value) => ({ value, label: GENDER_LABELS[value] })),
    records: { name: p.student.fullName, email: p.student.email, mobile: p.student.phone, college: p.student.chapter, degree: `${p.student.degree} · ${p.student.department}`, graduating: p.student.graduationYear },
    personal: p.personal,
  };
}

/** Saves with the web's code (age check, field rules, audit row and all). */
export async function mobileSavePersonal(memberId: string, body: unknown, meta: Meta) {
  await updatePersonal(await ensureStudentForMember(memberId), body, `student:${memberId}`, meta);
}
