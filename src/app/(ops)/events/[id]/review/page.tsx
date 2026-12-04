import { redirect } from "next/navigation";
import { requirePageAdmin } from "@/server/page-auth";

// Needs review now lives inside Attendance (board 27c); this address keeps old links working.
export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  redirect(`/events/${encodeURIComponent(id)}/attendance?tab=review`);
}
