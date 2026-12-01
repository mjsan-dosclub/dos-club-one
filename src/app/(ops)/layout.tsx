import "@/styles/one.css";
import Image from "next/image";
import type { ReactNode } from "react";
import { requirePageAdmin } from "@/server/page-auth";
import { OpsModules, OpsSidebar } from "./ops-nav";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

// Super Admin area (canvas 39, 40). Every page here requires a signed-in Super Admin; actions re-check on the server.
export default async function OpsLayout({ children }: { children: ReactNode }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return (
    <div className="one-shell">
      <header className="ops-header">
        <div className="one-brand">
          <Image src="/brand/dos-club-logo.png" alt="Descience Open Source Club" width={100} height={30} priority />
          <span className="one-tag">ONE</span>
        </div>
        <OpsModules />
        <div className="one-app-user">
          <div className="one-app-who">
            <div>{me.name}</div>
            <div className="one-mono one-muted">Super Admin</div>
          </div>
          <span className="one-avatar" aria-hidden="true">{initials(me.name)}</span>
        </div>
      </header>
      <div className="ops-body">
        <OpsSidebar />
        <main className="ops-main">{children}</main>
      </div>
    </div>
  );
}
