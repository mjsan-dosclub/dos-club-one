import "@/styles/one.css";
import Link from "next/link";
import { OneFooter } from "../(sign-in)/ui";

export const metadata = { title: { absolute: "Privacy policy · DOS Club One" } };

const EMAIL = "info@descienceosclub.com";

// Privacy policy of DOS Club ONE (DC-371). Public: Google Play and the App Store link here.
export default function PrivacyPage() {
  return (
    <div className="one-shell">
      <header className="vf-header">
        <div className="vf-brand"><div className="vf-dos vf-dos-lg">DOS</div><div className="vf-word">DOS Club <span>One</span></div></div>
        <Link href="/sign-in" className="vf-signin">Sign in</Link>
      </header>
      <main className="one-app-main m-main vf-main">
        <div className="one-card one-card-narrow one-privacy" style={{ margin: "0 auto", alignSelf: "start", height: "fit-content" }}>
          <h3>Privacy policy</h3>
          <p>DOS Club ONE is run by Descience Open Source Club, an initiative of Touchmark Descience Pvt Ltd. This policy covers the DOS Club ONE app and website.</p>
          <h3>Who it is for</h3>
          <p>DOS Club ONE is for college students. Membership is by invitation or through joining on our website.</p>
          <h3>What we hold</h3>
          <p><b>About you:</b> name, email, mobile number, date of birth, gender.</p>
          <p><b>Where you are:</b> city, state and hometown, as you type them. We do not read your phone&apos;s location.</p>
          <p><b>Your studies:</b> college, degree, department, year of study and course years.</p>
          <p><b>What you add:</b> skills, projects, education, internships, certifications, accomplishments, tools, interests, languages, profile links, resume and weekly report files.</p>
          <p><b>Your activity:</b> session registration and attendance, certificates, badges, hackathons you save, team requests, blocks and reports.</p>
          <p><b>Payments made on our website:</b> membership and renewal records and receipts, and the ID card you upload there to claim a master&apos;s price.</p>
          <p><b>Sign-in records:</b> IP address and the type of device or browser.</p>
          <p>The mobile app does not take payments.</p>
          <h3>Signing in</h3>
          <p>You sign in with Google, Microsoft or GitHub, or with Apple in the iPhone app. We receive your email and an account identifier. We never receive your password for those accounts.</p>
          <h3>App lock</h3>
          <p>The app lock uses your phone&apos;s own fingerprint, face or passcode. That information stays on your phone.</p>
          <h3>Why we use it</h3>
          <p>To run your membership, record attendance, issue certificates, suggest skills and hackathons, keep accounts secure, and send you messages about these.</p>
          <h3>Who can see it</h3>
          <p>DOS Club administrators.</p>
          <p>If you belong to a college chapter, your college&apos;s administrator sees your name, email, year of study, invite status, session attendance, certificate count and skills.</p>
          <p>Other members see your profile card only if you choose to show it.</p>
          <p>Service providers, such as our cloud hosting, process data for us.</p>
          <p>We do not sell your data. The app shows no ads.</p>
          <h3>How long we keep it</h3>
          <p>We keep your data while you are a member. When you ask us to delete your account, we delete it within 30 days. Payment records and issued certificates are kept.</p>
          <h3>Your requests</h3>
          <p>Email <a href={`mailto:${EMAIL}`}>{EMAIL}</a> from the address you sign in with to get a copy of your data, correct it, or delete your account. See also <Link href="/delete-account">Delete your account or request your data</Link>.</p>
        </div>
      </main>
      <OneFooter />
    </div>
  );
}
