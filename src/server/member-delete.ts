import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { DELETED_MEMBER_NAME, deletedMemberEmail, isDeletedMember } from "@/lib/deleted-member";
import { audit } from "./audit";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

export const deleteMemberSchema = z.object({ confirm: z.literal("DELETE") });

/**
 * Deletes a member on their request (DC-368). Sign-in, profile, activity, messages, the ID card and the linked student record go for good.
 * Payment records, certificates (with the name on them) and the audit log stay. OSF's own tables are never touched.
 */
export async function deleteMember(memberId: string, input: unknown, actor: SessionAdmin, meta: { ip?: string; userAgent?: string | null }) {
  if (actor.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can delete a member");
  if (!deleteMemberSchema.safeParse(input).success) throw new HttpError(400, "Type DELETE to confirm permanent deletion");
  await db.$transaction(async (tx) => {
    const m = await tx.member.findUnique({ where: { id: memberId } });
    if (!m) throw new HttpError(404, "Member not found");
    if (isDeletedMember(m)) throw new HttpError(409, "This member is already deleted");
    const own = { where: { memberId } };
    await tx.identityLink.deleteMany(own);
    await tx.invite.deleteMany(own);
    await tx.memberSession.deleteMany(own);
    await tx.emailMessage.deleteMany(own);
    await tx.passportCard.deleteMany(own);
    await tx.nudge.deleteMany(own);
    await tx.chapterStartReminder.deleteMany(own);
    await tx.memberPushSubscription.deleteMany(own);
    await tx.memberInterest.deleteMany(own);
    await tx.memberZing.deleteMany(own);
    await tx.hackathonSave.deleteMany(own);
    await tx.mastersClaim.deleteMany(own);
    await tx.badgeAward.deleteMany(own);
    await tx.chapterRenewalKeep.deleteMany(own);
    await tx.memberReport.deleteMany({ where: { OR: [{ reporterId: memberId }, { reportedId: memberId }] } });
    await tx.teamRequest.deleteMany({ where: { OR: [{ fromId: memberId }, { toId: memberId }] } });
    await tx.memberBlock.deleteMany({ where: { OR: [{ blockerId: memberId }, { blockedId: memberId }] } });
    await tx.certificate.updateMany({ where: { memberId }, data: { linkSentTo: null, linkTokenHash: null, linkSentAt: null } });
    // The student record, linked or filed under the same address, with everything that hangs from it.
    await tx.student.deleteMany({ where: { OR: [...(m.studentId ? [{ id: m.studentId }] : []), { email: { equals: m.email, mode: "insensitive" as const } }] } });
    const email = deletedMemberEmail(memberId);
    await tx.member.update({
      where: { id: memberId },
      data: {
        name: DELETED_MEMBER_NAME, email, emailKey: email, status: "DEACTIVATED", deactivatedAt: new Date(), activatedAt: null, expiresOn: null,
        mobile: null, yearOfStudy: null, courseStartYear: null, passOutYear: null, degreeId: null, departmentId: null, studentId: null, college: null,
        whatsappOptIn: false, consentedAt: null, registeredAt: null, certificateName: null, certificateNameConfirmedAt: null,
      },
    });
    await audit(tx, { actorId: actor.id, action: "member.delete", entity: "member", entityId: memberId, ip: meta.ip, userAgent: meta.userAgent ?? undefined });
  });
}
