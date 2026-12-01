import { redirect } from "next/navigation";
import { signedInHome } from "@/server/page-auth";
import { AdminAuthShell } from "../../admin-ui";
import { AdminSignInForm } from "../../admin-signin-form";

export const metadata = { title: { absolute: "College admin sign-in · DOS Club One" } };

export default async function CollegeSignInPage() {
  const home = await signedInHome();
  if (home) redirect(home);
  return (
    <AdminAuthShell>
      <AdminSignInForm portal="college" title="College admin sign-in" subtitle="This page is for college administrators only." />
    </AdminAuthShell>
  );
}
