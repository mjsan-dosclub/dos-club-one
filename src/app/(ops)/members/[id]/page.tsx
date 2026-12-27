import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/admin/chrome";
import { formatDay } from "@/lib/format-time";
import { getMemberProfile } from "@/server/chapter-students";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../events/ui";
import { manualBadgesOf } from "@/server/badges";
import { BadgesSection } from "./badges-section";
import { DeleteMemberSection } from "./delete-section";
import { isDeletedMember } from "@/lib/deleted-member";

export const metadata = { title: { absolute: "Student · DOS Club One" } };

const LABEL = { active: "Active", invited: "Invited", bounced: "Invite bounced", removed: "Removed" } as const;
const day = (iso: string | null) => (iso ? `${formatDay(new Date(iso))} ${new Date(iso).getUTCFullYear()}` : null);

// A One member's profile for the Super Admin: what they gave when they registered, their chapter and how they sign in. Read only.
export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const m = await getMemberProfile(id, me);
  if (!m) notFound();
  const badges = await manualBadgesOf(m.id);
  const facts: [string, string | null][] = [
    ["Email", m.email], ["Mobile", m.mobile], ["College", m.college], ["Year of study", m.yearOfStudy], ["WhatsApp updates", m.whatsappOptIn ? "Agreed" : "Not agreed"],
    ["Sign-in methods", m.providers.length ? m.providers.map((p) => p[0] + p.slice(1).toLowerCase()).join(", ") : "None yet"], ["Added", day(m.createdAt)], ["Registered", day(m.registeredAt)], ["Agreed to terms", day(m.consentedAt)],
    ["Activated", day(m.activatedAt)], ["Removed", day(m.deactivatedAt)],
  ];
  return (
    <>
      <Breadcrumb items={[["Chapters", "/chapters"], [m.chapter.name, `/chapters/${m.chapter.id}`], ["Student"]]} />
      <PageHead title={m.name} sub={`${LABEL[m.status]} · ${m.chapter.name}`}>
        <Link className="one-btn one-btn-ghost" href={`/chapters/${m.chapter.id}`}>Back to chapter</Link>
      </PageHead>
      <section className="one-card" style={{ maxWidth: 720 }}>
        <dl className="ops-facts">{facts.filter(([, v]) => v).map(([k, v]) => (<span key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></span>))}</dl>
      </section>
      {!isDeletedMember(m) && (
        <>
          <div style={{ maxWidth: 720, marginTop: 20 }}><BadgesSection memberId={m.id} rows={badges} /></div>
          <div style={{ maxWidth: 720, marginTop: 20 }}><DeleteMemberSection memberId={m.id} /></div>
        </>
      )}
    </>
  );
}
