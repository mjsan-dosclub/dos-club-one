import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { masterOptions } from "@/server/masters";
import { requirePageAdmin } from "@/server/page-auth";
import { getStudentProfile, isStudentCode } from "@/server/student-admin";
import { headers } from "next/headers";
import { getStudentActivityByEmail } from "@/server/student-activity";
import { ProfileActions } from "../profile-actions";
import { EventActivity } from "./event-activity";
import { hackathonBadgeFor, manualBadgesForStudent } from "@/server/badges";
import { BadgesSection } from "@/app/(ops)/members/[id]/badges-section";

export const metadata = { title: "Student" };

const TONE: Record<string, string> = { primary: "one-badge-ok", accent: "one-badge-info", deep: "one-badge-warn", muted: "one-badge-muted" };
const dash = <span className="sl-mut">—</span>;

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="stp-row"><span className="stp-k">{k}</span><span className="stp-v">{children}</span></div>;
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="stp-card"><div className="stp-card-t">{title}</div>{children}</section>;
}
const ext = (u: string | null) => (u ? <a className="sl-link" href={u} target="_blank" rel="noopener noreferrer">{u.replace(/^https?:\/\/(www\.)?/, "")}</a> : dash);

// Super Admin full student profile (board 103 B). Address: Students, then the student code.
export default async function StudentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN", "ADMIN"]);
  const { id } = await params;
  if (me.role === "ADMIN") { // an Admin sees only the Hackathon Participant check (DC-261), nothing else of the profile
    const b = await hackathonBadgeFor(id);
    if (!b) notFound();
    return (
      <div className="stp">
        <section className="stp-card stp-head"><h1 className="stp-name">{b.name}</h1><div className="stp-email">{b.code}</div></section>
        {b.row && b.memberId ? <BadgesSection memberId={b.memberId} rows={[b.row]} title="Hackathon badge" sub="Check what the student added, then confirm it. A reason is required and the change is kept in the audit log." /> : <section className="stp-card"><div className="stp-card-t">Hackathon badge</div><p className="sl-mut">This student has no One account yet, so there is nothing to confirm.</p></section>}
      </div>
    );
  }
  const h = await headers();
  const s = await getStudentProfile(id, me, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
  if (!s) notFound();
  if (!isStudentCode(id)) redirect(`/students/${s.code}`);
  const o = await masterOptions([s.degreeId, s.departmentId, s.statusId]);
  const tone = TONE[s.statusColor ?? ""] ?? "one-badge-muted";
  const badges = await manualBadgesForStudent(s.code);
  const activity = await getStudentActivityByEmail(s.signInEmail ?? s.email, me);
  return (
    <div className="stp">
      <section className="stp-card stp-head">
        <div className="stp-head-top">
          <div>
            <h1 className="stp-name">{s.name}</h1>
            <div className="stp-email">{s.email}</div>
            <div className="stp-meta">
              <span className={`one-badge ${tone}`}>{s.status}</span>
              <span className="stp-meta-k">Chapter</span>
              <Link className="sl-link" href={`/chapters/${s.chapterId}`}>{s.chapter}</Link>
            </div>
          </div>
          <Link className="one-btn one-btn-ghost" href="/students">Back to Students</Link>
        </div>
        <ProfileActions
          id={s.id} code={s.code}
          details={{ name: s.name, email: s.email, phone: s.phone, departmentId: s.departmentId, degreeId: s.degreeId, graduationYear: s.graduationYear, linkedin: s.linkedin, github: s.github }}
          statusId={s.statusId} hasAccount={!!s.account} deactivated={s.account?.status === "DEACTIVATED"} canReactivate={!!s.account?.canReactivate}
          options={{ departments: o.departments.filter((x) => x.isActive || x.id === s.departmentId), degrees: o.degrees.filter((x) => x.isActive || x.id === s.degreeId), statuses: o.statuses.filter((x) => x.isActive || x.id === s.statusId) }}
        />
      </section>
      <div className="stp-gap" />
      <div className="stp-grid">
        <Card title="Profile">
          <Row k="Code">{s.code}</Row><Row k="Status">{s.status}</Row><Row k="Phone">{s.phone}</Row><Row k="Department">{s.department}</Row><Row k="Degree">{s.degree}</Row>
          <Row k="Year of study">{s.yearOfStudy ?? dash}</Row><Row k="Grad. year">{s.graduationYear}</Row><Row k="LinkedIn">{ext(s.linkedin)}</Row><Row k="GitHub">{ext(s.github)}</Row>
        </Card>
        <Card title="Membership">
          <Row k="Chapter"><Link className="sl-link" href={`/chapters/${s.chapterId}`}>{s.chapter}</Link></Row>
          <Row k="Sign-in account">{s.account?.state ?? dash}</Row><Row k="Joined">{s.joined}</Row><Row k="Term ends">{s.termEnds ?? dash}</Row><Row k="How joined">{s.howJoined}</Row>
        </Card>
      </div>
      <div className="stp-gap" />
      <div className="stp-grid">
        <Card title="Attendance and certificates">
          <Row k="Attended">{s.attended ? `${s.attended.n} of ${s.attended.of}${s.attended.percent == null ? "" : ` (${s.attended.percent}%)`}` : dash}</Row>
          <Row k="Certificates">{s.certificates ?? dash}</Row><Row k="Last attended">{s.lastAttended ?? dash}</Row>
        </Card>
        <Card title="Skills and Passport">
          <Row k="Skills added">{s.skills ?? dash}</Row>
          <Row k="Passport ID">{s.passportId ? <span className="sl-code">{s.passportId}</span> : dash}</Row><Row k="Passport status">{s.passportStatus ?? dash}</Row>
        </Card>
      </div>
      <div className="stp-gap" />
      <EventActivity activity={activity} />
      {badges && <BadgesSection memberId={badges.memberId} rows={badges.rows} />}
      <div className="stp-gap" />
      <Card title="Activity">
        {s.activity.map((a, i) => <Row key={i} k={a.date}>{a.text}</Row>)}
        <div className="stp-note">Every view by Super Admin is logged.</div>
      </Card>
    </div>
  );
}
