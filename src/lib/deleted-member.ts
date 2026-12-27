// A member deleted on request (DC-368) stays as an emptied row so payment records and certificates keep their link.
export const DELETED_MEMBER_NAME = "Deleted member";
export const DELETED_MEMBER_DOMAIN = "deleted.invalid";
export const deletedMemberEmail = (id: string) => `deleted-${id}@${DELETED_MEMBER_DOMAIN}`;
export const isDeletedMember = (m: { email: string }) => m.email.endsWith(`@${DELETED_MEMBER_DOMAIN}`);
