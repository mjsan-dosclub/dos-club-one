import { notFound } from "next/navigation";
import { MASTER_LABELS, MASTER_TYPES, type MasterType } from "@/lib/validation/masters";
import { listMaster } from "@/server/masters";
import { canEdit, requirePageAdmin } from "@/server/page-auth";
import { MasterManager } from "./master-manager";

export async function generateMetadata({ params }: PageProps<"/masters/[type]">) {
  const { type } = await params;
  return { title: MASTER_LABELS[type as MasterType]?.plural ?? "Masters" };
}

export default async function MasterPage({ params }: PageProps<"/masters/[type]">) {
  const admin = await requirePageAdmin();
  const { type } = await params;
  if (!(MASTER_TYPES as readonly string[]).includes(type) || type === "institutions") notFound(); // Institutions are no longer a master page: chapters replace them (DC-137)
  const t = type as MasterType;
  const rows = await listMaster(t);
  return (
    <>
      <MasterManager type={t} rows={rows} editable={canEdit(admin)} />
    </>
  );
}
