import { redirect } from "next/navigation";
import { currentSignInState } from "@/server/page-auth";
import { AdminAuthShell } from "../admin-ui";
import { EnrolSteps } from "../enrol-steps";

export const metadata = { title: { absolute: "Set up two-step verification · DOS Club One" } };

export default async function EnrolPage() {
  const s = await currentSignInState();
  if (s.state === "anonymous") redirect("/login");
  if (s.state === "needs_totp") redirect("/login/totp");
  // A signed-in admin stays here only while the recovery codes are on screen; the client moves on when they press Finish.
  return (
    <AdminAuthShell>
      <EnrolSteps />
    </AdminAuthShell>
  );
}
