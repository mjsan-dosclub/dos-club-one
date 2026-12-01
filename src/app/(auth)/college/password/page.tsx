import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { resolveSession, SESSION_COOKIE } from "@/server/auth/session";
import { AdminAuthShell } from "../../admin-ui";
import { PasswordForm } from "./password-form";

export const metadata = { title: { absolute: "Choose your password · DOS Club One" } };

export default async function CollegePasswordPage() {
  const s = await resolveSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s || s.mfaPassed) redirect("/college/sign-in");
  const a = await db.adminUser.findUnique({ where: { id: s.admin.id }, select: { mustChangePassword: true, totpEnabled: true } });
  if (!a?.mustChangePassword) redirect(a?.totpEnabled ? "/login/totp" : "/enrol-2fa");
  return (
    <AdminAuthShell>
      <PasswordForm />
    </AdminAuthShell>
  );
}
