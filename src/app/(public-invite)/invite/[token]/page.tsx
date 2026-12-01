import { redirect } from "next/navigation";

// The link in the invite email (DC-020): /invite/<token>. It carries the person to the invite landing on the sign-in page.
export default async function InviteLink({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  redirect(`/sign-in?invite=${encodeURIComponent(token.slice(0, 200))}`);
}
