import type { ReactNode } from "react";
import { requirePageAdmin } from "@/server/page-auth";
import { OpsFrame } from "./ops-frame";

// Super Admin area (canvas 39, 40). Every page here requires a signed-in Super Admin; actions re-check on the server.
export default async function OpsLayout({ children }: { children: ReactNode }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return <OpsFrame me={me}>{children}</OpsFrame>;
}
