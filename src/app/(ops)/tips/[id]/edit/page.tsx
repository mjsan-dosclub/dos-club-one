import { notFound } from "next/navigation";
import { requirePageAdmin } from "@/server/page-auth";
import { getTip, tipChoices } from "@/server/tips";
import { PageHead } from "../../../events/ui";
import { DeleteTip } from "../../delete-tip";
import { TipForm } from "../../tip-form";

export const metadata = { title: { absolute: "Edit tip · DOS Club One" } };

export default async function EditTipPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const tip = /^[1-9]\d{0,9}$/.test(id) ? await getTip(me, Number(id)) : null;
  if (!tip) notFound();
  const choices = await tipChoices(me, tip.domain);
  return (
    <>
      <PageHead title="Edit tip" />
      <TipForm id={tip.id} initial={{ text: tip.text, episode_id: tip.episode_id, speaker_id: tip.speaker_id, domain: tip.domain, is_tip_of_week: tip.is_tip_of_week, published: tip.published_at !== null }} choices={choices} />
      <DeleteTip id={tip.id} />
    </>
  );
}
