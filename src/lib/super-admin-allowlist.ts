// SCOPE.md "Roles and sign-in": Super Admin sign-in is for allow-listed accounts only. These are addresses, not secrets.
export const SUPER_ADMIN_ALLOWLIST: readonly string[] = ["info@descienceosclub.com", "karthikeyan@originbi.com"];

export const isSuperAdminAllowed = (email: string, list: readonly string[] = SUPER_ADMIN_ALLOWLIST) => list.includes(email.trim().toLowerCase());

/** Where a signed-in admin lands (canvas 39, 20). Old portal roles keep "/". */
export function homeFor(role: string): string {
  return role === "SUPER_ADMIN" ? "/chapters" : role === "COLLEGE_ADMIN" ? "/college/seats" : "/";
}
