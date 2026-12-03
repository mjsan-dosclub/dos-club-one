import Link from "next/link";
import { Meter, ReadinessChip } from "@/components/skills/level-bar";
import { bannerFor } from "@/server/announcements";
import { listNudges } from "@/server/nudges";
import { getProfile } from "@/server/profile";
import { requireStudentPage } from "@/server/student/session";

export const metadata = { title: "Skills" };

// My record (canvas 44): what is new, readiness for the target role, suggestions, profile completeness and the student's own skills.
export default async function StudentHome() {
  const me = await requireStudentPage();
  const [profile, nudges, banner] = await Promise.all([getProfile(me.studentId), listNudges(me.userId), bannerFor(me.userId)]);
  const newRoles = nudges.filter((n) => n.kind === "NEW_ROLE").length;
  const suggested = nudges.filter((n) => n.kind !== "NEW_ROLE");
  const mine = [
    ...profile.gap.rows.filter((r) => r.current > 0).map((r) => ({ code: r.code, name: r.name, level: r.current })),
    ...profile.otherSkills.map((k) => ({ code: k.code, name: k.name, level: k.verified ?? k.self })),
  ];
  return (
    <div style={{ display: "grid", gap: 20, marginTop: 20 }}>
      {banner && (
        <section className="m-banner" data-testid="announcement-banner">
          <div>
            <div className="m-banner-tag">{banner.title.toUpperCase()}</div>
            <div className="m-banner-text">{banner.body}</div>
          </div>
          <Link className="one-btn m-banner-btn" href="/student/career-plan">Check your skills</Link>
        </section>
      )}
      {newRoles > 0 && (
        <section className="m-banner" data-testid="new-roles">
          <div>
            <div className="m-banner-tag">NEW THIS WEEK</div>
            <div className="m-banner-text">{newRoles} new {newRoles === 1 ? "role was" : "roles were"} added. Check how your skills match.</div>
          </div>
          <Link className="one-btn m-banner-btn" href="/student/career-plan">See new roles</Link>
        </section>
      )}
      <div className="m-cols">
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section className="one-card" aria-labelledby="ready-h">
            <span className="one-eyebrow" id="ready-h">Readiness for your target role</span>
            {profile.targetRole ? (
              <>
                <div className="m-between"><strong style={{ fontSize: 20 }}>{profile.targetRole.name}</strong><span style={{ fontSize: 26, fontWeight: 600 }}>{Math.round(profile.gap.share * 100)}%</span></div>
                <Meter value={Math.round(profile.gap.share * 100)} label="Readiness" />
                <p className="one-muted" style={{ margin: "8px 0 0", fontSize: 13 }}>
                  <ReadinessChip readiness={profile.gap.readiness} /> {profile.gap.met} of {profile.gap.total} required skills at the level needed.
                </p>
                <p style={{ marginTop: 12 }}><Link className="one-btn one-btn-ghost" href="/student/career-plan">Open career plan</Link></p>
              </>
            ) : (
              <>
                <p className="one-muted" style={{ margin: "10px 0 0" }}>No target role yet. Pick one and we show what to learn next.</p>
                <p style={{ marginTop: 12 }}><Link className="one-btn" href="/student/career-plan">Choose a target role</Link></p>
              </>
            )}
          </section>
          <section className="one-card" aria-labelledby="sug-h">
            <h3 id="sug-h" style={{ margin: 0 }}>Suggested for you</h3>
            <p className="one-muted" style={{ margin: "4px 0 10px", fontSize: 13 }}>Because you added a project or internship, or attended a session</p>
            {suggested.length === 0 ? (
              <p className="one-muted" style={{ fontSize: 13 }}>Nothing new right now. Add a project or an internship and suggestions appear here.</p>
            ) : (
              <ul className="m-rows">
                {suggested.map((n) => (
                  <li key={n.id}>
                    <div><strong>{n.title}</strong><div className="one-muted" style={{ fontSize: 12.5 }}>{n.body}</div></div>
                    <Link className="one-btn one-btn-ghost" href={n.href}>Open</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section className="one-card" aria-labelledby="prof-h">
            <span className="one-eyebrow" id="prof-h">Profile</span>
            <div style={{ fontSize: 24, fontWeight: 600, margin: "6px 0 8px" }}>{profile.completeness}% complete</div>
            <Meter value={profile.completeness} label="Profile completeness" />
            <p className="one-muted" style={{ margin: "8px 0 0", fontSize: 13 }}>Add certifications, projects and tools to reach 100%.</p>
            <p style={{ marginTop: 12 }}><Link className="one-btn one-btn-ghost" href="/student/profile">Update my profile</Link></p>
          </section>
          <section className="one-card" aria-labelledby="mine-h" data-testid="my-skills">
            <span className="one-eyebrow" id="mine-h">Your skills</span>
            {mine.length === 0 ? (
              <p className="one-muted" style={{ margin: "10px 0 0", fontSize: 13 }}>You have not rated any skills yet. <Link className="one-link" href="/student/profile">Add skills</Link></p>
            ) : (
              <ul className="m-rows m-rows-tight">
                {mine.map((k) => (
                  <li key={k.code}><span>{k.name}</span><span className="one-badge one-badge-ok">Level {k.level}</span></li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
