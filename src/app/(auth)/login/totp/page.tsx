import { redirect } from "next/navigation";
import { signedInHome, currentSignInState } from "@/server/page-auth";
import { AdminAuthShell } from "../../admin-ui";
import { CodeFormSix } from "../../code-form-six";

export const metadata = { title: { absolute: "Enter your code · DOS Club One" } };

export default async function TotpPage() {
  const home = await signedInHome();
  if (home) redirect(home);
  const s = await currentSignInState();
  if (s.state === "anonymous") redirect("/login");
  if (s.state === "needs_enrol") redirect("/enrol-2fa");
  return (
    <AdminAuthShell>
      <CodeFormSix endpoint="/api/auth/totp" kind="totp" />
    </AdminAuthShell>
  );
}
