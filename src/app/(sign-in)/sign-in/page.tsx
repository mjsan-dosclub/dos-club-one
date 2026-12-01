import { cookies } from "next/headers";
import { AuthCard } from "../../(auth)/auth-card";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { signOutMember, startSignIn } from "./actions";

export const metadata = { title: "Sign in" };

const PROVIDERS = [
  { id: "google", label: "Continue with Google" },
  { id: "microsoft-entra-id", label: "Continue with Microsoft" },
  { id: "github", label: "Continue with GitHub" },
];

// TODO(QUESTION) OQ-9: all sign-in screen copy here and on /sign-in/pending and /sign-in/blocked is a plain placeholder; owner to supply final wording.
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ invite?: string; error?: string }> }) {
  const { invite, error } = await searchParams;
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (me) {
    return (
      <AuthCard title="You are signed in" subtitle={me.name} tagline="DOS Club One">
        <form action={signOutMember}>
          <button className="btn btn-primary" type="submit">Sign out</button>
        </form>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Sign in" subtitle="Use the Google, Microsoft or GitHub account linked to your DOS Club invitation." tagline="DOS Club One">
      {error && <p role="alert" className="hint" style={{ marginBottom: "1rem" }}>Sign-in did not complete. Please try again.</p>}
      <form action={startSignIn} style={{ display: "grid", gap: "0.75rem" }}>
        {invite && <input type="hidden" name="invite" value={invite} />}
        {PROVIDERS.map((p) => (
          <button key={p.id} className="btn btn-primary" type="submit" name="provider" value={p.id}>{p.label}</button>
        ))}
      </form>
    </AuthCard>
  );
}
