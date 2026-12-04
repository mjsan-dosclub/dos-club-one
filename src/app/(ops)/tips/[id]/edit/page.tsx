import { redirect } from "next/navigation";

// The form now lives on the Tips page (board 35).
export default async function EditTipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(/^[1-9]\d{0,9}$/.test(id) ? `/tips?edit=${id}` : "/tips");
}
