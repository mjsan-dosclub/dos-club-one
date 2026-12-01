import { cookies } from "next/headers";
import { formatDay } from "@/lib/format-time";
import { decodeFlash, FLASH_COOKIE } from "@/server/identity/flash";
import { OneShell, supportMail } from "../../ui";

export const metadata = { title: { absolute: "Access blocked · DOS Club One" } };

export default async function BlockedPage() {
  const flash = decodeFlash((await cookies()).get(FLASH_COOKIE)?.value);
  // TODO(QUESTION) OQ-12: the canvas has no card for "this sign-in belongs to another member" (I10); plain wording below until the owner supplies it.
  const conflict = flash?.kind === "conflict";
  return (
    <OneShell>
      <div className="one-center">
        <div className="one-card one-card-narrow">
          <span className="one-badge one-badge-danger">{conflict ? "Account conflict" : "Account deactivated"}</span>
          {conflict ? (
            <>
              <h3>This account cannot sign in</h3>
              <p>This sign-in is already linked to another member. Please contact support.</p>
            </>
          ) : (
            <>
              <h3>{flash?.at ? `Your access was removed on ${formatDay(new Date(flash.at))}` : "Your access was removed"}</h3>
              <p>Your college admin removed this seat. Your past certificates stay valid. Contact your college admin to ask why.</p>
            </>
          )}
          <div className="one-actions">
            <a className="one-btn" href={supportMail}>{conflict ? "Contact support" : "Contact college admin"}</a>
          </div>
        </div>
      </div>
    </OneShell>
  );
}
