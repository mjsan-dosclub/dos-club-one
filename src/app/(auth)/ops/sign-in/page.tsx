import { redirect } from "next/navigation";
import { signedInHome } from "@/server/page-auth";
import { AdminAuthShell } from "../../admin-ui";
import { AdminSignInForm } from "../../admin-signin-form";

export const metadata = { title: { absolute: "Super Admin sign-in · DOS Club One" } };

export default async function OpsSignInPage() {
  const home = await signedInHome();
  if (home) redirect(home);
  return (
    <AdminAuthShell>
      <AdminSignInForm portal="ops" title="Super Admin sign-in" subtitle="Allow-listed accounts only. Every sign-in is logged." />
    </AdminAuthShell>
  );
}
