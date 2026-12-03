import { listDegreeLinks } from "@/server/degree-links";
import { requirePageAdmin } from "@/server/page-auth";
import { DegreeLinks } from "./degree-links";

export const metadata = { title: "Degree and department links" };

// Board 83: pick a degree, tick its departments, save once (DC-075, DC-091).
export default async function DegreeLinksPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { degrees, departments } = await listDegreeLinks(me);
  return <DegreeLinks degrees={degrees} departments={departments} />;
}
