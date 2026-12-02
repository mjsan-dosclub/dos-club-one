import { requirePageAdmin } from "@/server/page-auth";
import { tipChoices } from "@/server/tips";
import { PageHead } from "../../events/ui";
import { TipForm } from "../tip-form";

export const metadata = { title: { absolute: "Add tip · DOS Club One" } };

export default async function NewTipPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const choices = await tipChoices(me);
  return (
    <>
      <PageHead title="Add tip" sub="Tips stay as drafts until you tick Published." />
      <TipForm id={null} initial={{ text: "", episode_id: null, speaker_id: null, domain: null, is_tip_of_week: false, published: false }} choices={choices} />
    </>
  );
}
