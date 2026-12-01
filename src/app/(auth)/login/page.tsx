import { redirect } from "next/navigation";

// The shared T-Portal login is retired (DC-015): Super Admin signs in at /ops/sign-in, College admins at /college/sign-in.
export default function LoginPage() {
  redirect("/ops/sign-in");
}
