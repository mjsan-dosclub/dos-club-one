import { requirePageAdmin } from "@/server/page-auth";
import { speakerDomainChoices } from "@/server/speakers";
import { PageHead } from "../../events/ui";
import { SpeakerForm } from "../speaker-form";

export const metadata = { title: { absolute: "New speaker · DOS Club One" } };

export default async function NewSpeakerPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const domains = await speakerDomainChoices(me);
  return (
    <>
      <PageHead title="New speaker" />
      <SpeakerForm id={null} domains={domains} initial={{ name: "", honorific: "", designation: "", company: "", bio: "", linkedin_url: "", domains: [], is_published: true, photo_url: "" }} />
    </>
  );
}
