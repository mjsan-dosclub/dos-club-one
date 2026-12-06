import { redirect } from "next/navigation";

// Students are invited from Chapters, so this page is closed (DC-217).
export default function Page() {
  redirect("/students");
}
