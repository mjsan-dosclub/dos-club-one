import { redirect } from "next/navigation";
import { signedInHome, currentSignInState } from "@/server/page-auth";
import { AdminAuthShell } from "../../admin-ui";
import { CodeFormSix } from "../../code-form-six";

export const metadata = { title: { absolute: "Use a recovery code · DOS Club One" } };

export default async function RecoveryPage() {
  const home = await signedInHome();
  if (home) redirect(home);
  const s = await currentSignInState();
  if (s.state !== "needs_totp") redirect("/login");
  return (
    <AdminAuthShell>
      <CodeFormSix endpoint="/api/auth/recovery" kind="recovery" />
    </AdminAuthShell>
  );
}
