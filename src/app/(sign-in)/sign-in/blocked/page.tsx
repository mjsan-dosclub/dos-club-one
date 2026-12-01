import { AuthCard } from "../../../(auth)/auth-card";

export const metadata = { title: "Access blocked" };

export default function BlockedPage() {
  return (
    <AuthCard title="This account cannot sign in" subtitle="Please contact your college admin or DOS Club support." tagline="DOS Club One">
      <a className="btn btn-primary" href="/sign-in">Back to sign in</a>
    </AuthCard>
  );
}
