import "@/styles/one.css";
import Link from "next/link";
import { OneFooter } from "../(sign-in)/ui";

export const metadata = { title: { absolute: "Delete your account · DOS Club One" } };

const EMAIL = "info@descienceosclub.com";
const mail = (subject: string) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

// How to ask for account deletion or your data (DC-368; wording approved by the owner). Public: Google Play links here.
// Students only ask by email; only a Super Admin can delete.
export default function DeleteAccountPage() {
  return (
    <div className="one-shell">
      <header className="vf-header">
        <div className="vf-brand"><div className="vf-dos vf-dos-lg">DOS</div><div className="vf-word">DOS Club <span>One</span></div></div>
        <Link href="/sign-in" className="vf-signin">Sign in</Link>
      </header>
      <main className="one-app-main m-main vf-main">
        <div className="one-card one-card-narrow" style={{ margin: "0 auto", alignSelf: "start", height: "fit-content" }}>
          <h3>Delete your account or request your data</h3>
          <p>DOS Club ONE, by Touchmark Descience Pvt Ltd.</p>
          <p>Email <a href={mail("Delete my account")}>{EMAIL}</a> from the email address you use to sign in. Use the subject &quot;Delete my account&quot; or &quot;<a href={mail("Request my data")}>Request my data</a>&quot;.</p>
          <p>We will delete your account within 30 days of your request. Payment records and issued certificates are kept.</p>
        </div>
      </main>
      <OneFooter />
    </div>
  );
}
