import { requireMember } from "@/server/member-auth";
import { activeInterests, getZing } from "@/server/zing";
import { ZingHead } from "../zing-head";
import { ZingForm } from "./zing-form";

export const metadata = { title: { absolute: "Zing profile · DOS Club One" } };

export default async function ProfilePage() {
  const me = await requireMember();
  const [interests, { zing, interestIds }] = await Promise.all([activeInterests(), getZing(me.memberId)]);
  return (
    <>
      <ZingHead title="Your zing profile" sub="Tell us what you care about. We find the hackathons and the people." />
      <ZingForm interests={interests} picked={interestIds} z={zing ? { skills: zing.skills ?? "", tech: zing.tech ?? "", rolesHave: zing.rolesHave ?? "", rolesLearn: zing.rolesLearn ?? "", contribution: zing.contribution ?? "", city: zing.city ?? "", travel: zing.travel ?? "", linkedin: zing.linkedin ?? "", github: zing.github ?? "", discord: zing.discord ?? "", useAnswers: zing.useAnswers, showCard: zing.showCard } : null} />
    </>
  );
}
