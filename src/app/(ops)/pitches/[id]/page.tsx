import { notFound, redirect } from "next/navigation";
import { requirePageAdmin } from "@/server/page-auth";
import { getPitch } from "@/server/pitches";

// Board 30 shows an enquiry's details under the list, so the old page now just points there (a trashed one goes to the trash).
export default async function PitchPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const a = /^[1-9]\d{0,9}$/.test(id) ? await getPitch(me, Number(id)) : null;
  if (!a) notFound();
  redirect(a.deleted_at ? "/pitches/trash" : `/pitches?open=${a.id}`);
}
