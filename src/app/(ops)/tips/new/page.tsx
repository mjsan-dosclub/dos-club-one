import { redirect } from "next/navigation";

// The form now lives on the Tips page (board 35).
export default function NewTipPage() { redirect("/tips"); }
