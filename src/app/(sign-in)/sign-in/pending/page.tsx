import { AuthCard } from "../../../(auth)/auth-card";

export const metadata = { title: "Waiting for approval" };

// Same text for every reason (not enrolled, unverified email, invite mismatch): it must not reveal who is enrolled (I01, I15).
export default function PendingPage() {
  return (
    <AuthCard title="Ask your college admin to approve this account" subtitle="We could not match this sign-in to a DOS Club invitation. Ask your college admin to approve it, then sign in again." tagline="DOS Club One">
      <a className="btn btn-primary" href="/sign-in">Back to sign in</a>
    </AuthCard>
  );
}
