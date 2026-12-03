import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { formatClock } from "@/lib/format-time";
import { SIGN_IN_PATHS } from "@/server/identity/callback";
import { decodeFlash, FLASH_COOKIE } from "@/server/identity/flash";
import { profileComplete } from "@/lib/validation/member";
import { signInSpeakers, signInStats } from "@/server/public-stats";
import { getInvitePreview } from "@/server/identity/invite";
import { chapterBlockForToken, MEMBER_SESSION_COOKIE, resolveMemberSession, sessionEndReason } from "@/server/identity/session";
import { ChapterBlockCard } from "../chapter-block-card";
import { SpeakerFloat } from "../speaker-float";
import { Notice, OSF_URL, OneShell, ProviderButtons } from "../ui";
import { signInAgain } from "./actions";

export const metadata = { title: { absolute: "Sign in · DOS Club One" } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ invite?: string; error?: string }> }) {
  const { invite, error } = await searchParams;
  const jar = await cookies();
  const token = jar.get(MEMBER_SESSION_COOKIE)?.value;
  const me = await resolveMemberSession(token);

  if (me) {
    const mem = await db.member.findUnique({ where: { id: me.memberId }, select: { registeredAt: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true } });
    const registered = !!mem && profileComplete(mem);
    if (!registered) redirect(SIGN_IN_PATHS.firstTime);
    redirect("/home");
  }

  // A signed-in student whose chapter has since been suspended or has ended sees the blocked card, not a generic sign-in.
  const blocked = token ? await chapterBlockForToken(token) : null;
  if (blocked) {
    return (
      <OneShell>
        <div className="one-center"><ChapterBlockCard reason={blocked.reason} chapter={blocked.chapterName} on={blocked.on} /></div>
      </OneShell>
    );
  }

  const ended = token ? await sessionEndReason(token) : null;
  if (ended) {
    return (
      <OneShell>
        <div className="one-center">
          <div className="one-card one-card-narrow">
            <span className="one-badge one-badge-danger">Signed in elsewhere</span>
            <h3>You were signed out</h3>
            <p>Your account was opened on another device at {formatClock(ended.at)}. Sign in again to continue here.</p>
            <form action={signInAgain} className="one-actions">
              <button className="one-btn" type="submit">Sign in again</button>
            </form>
          </div>
        </div>
      </OneShell>
    );
  }

  // Invite landing (canvas 05): only for a token that is still valid.
  const preview = invite ? await getInvitePreview(invite) : null;
  if (invite && preview) {
    const flash = decodeFlash(jar.get(FLASH_COOKIE)?.value);
    const mismatch = flash?.kind === "invite_mismatch" ? flash : null;
    return (
      <OneShell>
        <main className="one-invite">
          <div style={{ flex: 1, minWidth: 280 }}>
            <span className="one-badge one-badge-info" style={{ marginBottom: 14 }}>Seat invite</span>
            <h1>{preview.college ?? "Your college"}<br />has reserved a seat for you</h1>
            <p className="one-sub" style={{ fontSize: 16, maxWidth: 460, marginTop: 16 }}>This link works once and only for the email your college registered. Sign in with that account to claim your seat.</p>
          </div>
          <div className="one-card one-invite-panel">
            <div className="one-eyebrow">Invited email</div>
            <div className="one-mono" style={{ fontSize: 14, margin: "6px 0 18px" }}>{preview.maskedEmail}</div>
            <ProviderButtons invite={invite} pill />
            {mismatch && (
              <div style={{ marginTop: 16 }}>
                <Notice danger title="This is a different account">
                  {mismatch.email ? `You signed in as ${mismatch.email}. ` : ""}Use the account the invite was sent to, or ask your college admin to resend it to another email.
                </Notice>
              </div>
            )}
          </div>
        </main>
      </OneShell>
    );
  }

  // Main sign-in (canvas Main). The counts are real OSF numbers (DC-065); the floating speakers are the starred ones from the speaker library (DC-085).
  const [stats, speakers] = await Promise.all([signInStats().catch(() => null), signInSpeakers().catch(() => [])]);
  return (
    <div className="one-shell">
      <div className="one-split">
        <section className="one-hero" aria-label="About DOS Club One">
          <div>
            <div className="one-brand">
              <Image src="/brand/dos-club-logo.png" alt="Descience Open Source Club" width={133} height={40} priority />
              <span className="one-tag">ONE</span>
            </div>
            <h1>
              Your Friday night just got a <span className="one-grad-text">commit history.</span>
            </h1>
            <p>Live every Friday at 7 PM IST. Learn from people who ship real software, then map your skills to real roles.</p>
            {stats && stats.episodes > 0 && (
              <div className="one-stats" aria-label="Open Source Friday so far">
                <div><b>{stats.episodes.toLocaleString("en-IN")}</b><span>episodes</span></div>
                <div><b>{stats.registrations.toLocaleString("en-IN")}</b><span>registrations</span></div>
                <div><b>52</b><span>weeks of access</span></div>
              </div>
            )}
          </div>
          <SpeakerFloat speakers={speakers} />
          <div className="one-features">
            <div className="one-feature"><b>Certificates</b><span>Every session you attend, verifiable.</span></div>
            <div className="one-feature"><b>Skills DNA</b><span>Map your skills to roles. New roles added often.</span></div>
            <div className="one-feature"><b>Hackathons</b><span>Find teams and events.</span></div>
          </div>
        </section>
        <section className="one-signin" aria-labelledby="signin-title">
          <div className="one-signin-body">
            <div className="one-signin-inner">
              <h2 id="signin-title">Welcome back</h2>
              <div className="one-sub" style={{ fontSize: 14, margin: "6px 0 24px" }}>Sign in to DOS Club One</div>
              {error && (
                <div style={{ marginBottom: 16 }}>
                  <Notice danger title="Sign-in did not complete">Please try again.</Notice>
                </div>
              )}
              <ProviderButtons />
              <div style={{ marginTop: 22 }}>
                <Notice title="DOS Club One is invite-only">Use the account your invitation was sent to.</Notice>
              </div>
              <div className="one-sub" style={{ marginTop: 22, fontSize: 12 }}>By signing in you agree to the Terms and Privacy Policy.</div>
              <div style={{ marginTop: 22, borderTop: "1px solid var(--one-border)", paddingTop: 18, fontSize: 13.5 }}>
                Need access?{" "}
                <a className="one-link" href={OSF_URL}>Join through Open Source Friday &#8599;</a>
              </div>
            </div>
          </div>
          <div className="one-signin-foot">
            <span>&copy; 2026 Descience Open Source Club</span>
            <span>Help &middot; Privacy &middot; Terms</span>
          </div>
        </section>
      </div>
    </div>
  );
}

