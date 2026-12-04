import { requireCollegeAdmin } from "@/server/page-auth";

export const metadata = { title: { absolute: "Subscription · DOS Club One" } };

// Board 96 (DC-160). Step 1 of docs/RENEWAL-BUILD.md: the page and its heading, showing the Waiting state, which is the only state that can be told today. Renewal records, Choose students to keep, Nothing to choose and Renewed come with the renewal tables (step 6).
export default async function SubscriptionPage() {
  await requireCollegeAdmin();
  return (
    <div className="cs-page">
      <div className="cs-head">
        <div>
          <h1>Subscription</h1>
          <div className="one-sub">Your chapter term and renewal. Colleges pay offline; DOS Club records the payment.</div>
        </div>
      </div>
      <div className="cs-gap" />
      <div className="one-card cs-state">
        <div className="one-eyebrow">Waiting</div>
        <div>Waiting for DOS Club</div>
        <p>Your renewal is not recorded yet. Colleges pay offline. We will email you when it is.</p>
      </div>
    </div>
  );
}
