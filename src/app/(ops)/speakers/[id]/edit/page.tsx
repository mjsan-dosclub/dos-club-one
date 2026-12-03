import { notFound } from "next/navigation";
import { speakerPhotoSrc, storedPhotoSrc } from "@/lib/speaker-photo";
import { osfSpeakerPhotos } from "@/server/osf-photos";
import { requirePageAdmin } from "@/server/page-auth";
import { getSpeaker, speakerDomainChoices } from "@/server/speakers";
import { PageHead } from "../../../events/ui";
import { SpeakerForm } from "../../speaker-form";

export const metadata = { title: { absolute: "Edit speaker · DOS Club One" } };

export default async function EditSpeakerPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const s = /^[1-9]\d{0,9}$/.test(id) ? await getSpeaker(me, Number(id)) : null;
  if (!s) notFound();
  const domains = await speakerDomainChoices(me, s.domains);
  return (
    <>
      <PageHead title={`Edit ${s.name}`} />
      <SpeakerForm id={s.id} domains={domains} initial={{ name: s.name, honorific: s.honorific ?? "", designation: s.designation ?? "", company: s.company ?? "", bio: s.bio ?? "", linkedin_url: s.linkedin_url ?? "", domains: s.domains, is_published: s.is_published, photo_url: storedPhotoSrc(s.photo_url, s.id, s.updated_at) ?? speakerPhotoSrc(s.photo_url, process.env.SUPABASE_URL) ?? speakerPhotoSrc((await osfSpeakerPhotos())?.get(s.id)) ?? "" }} />
    </>
  );
}
