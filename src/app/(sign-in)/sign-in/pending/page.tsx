import { cookies } from "next/headers";
import { decodeFlash, FLASH_COOKIE } from "@/server/identity/flash";
import { OSF_URL, OneShell, supportMail } from "../../ui";

export const metadata = { title: { absolute: "Not enrolled yet · DOS Club One" } };

// One card for every "not enrolled" reason (unverified email, forwarded invite, unknown account): it never says which (I01, I15).
export default async function NotEnrolledPage() {
  const flash = decodeFlash((await cookies()).get(FLASH_COOKIE)?.value);
  const email = flash?.kind === "not_enrolled" ? flash.email : null;
  return (
    <OneShell>
      <div className="one-center">
        <div className="one-card one-card-narrow">
          <span className="one-badge one-badge-warn">Not enrolled yet</span>
          <h3>Your email is not on a roster</h3>
          <p>
            We could not find {email ?? "that email"} in any college chapter. Ask your college admin to send you an invite, or join through Open Source Friday.
          </p>
          <div className="one-actions">
            <a className="one-btn" href={OSF_URL}>Join on OSF</a>
            <a className="one-btn one-btn-ghost" href={supportMail}>Contact support</a>
          </div>
        </div>
      </div>
    </OneShell>
  );
}
