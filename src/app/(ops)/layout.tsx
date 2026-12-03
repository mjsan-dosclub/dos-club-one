import "@/styles/one.css";
import Image from "next/image";
import type { ReactNode } from "react";
import { AuthWatcher } from "@/components/auth-watcher";
import { ToastProvider } from "@/components/toast";
import { listFavourites } from "@/server/admin-favourites";
import { newPitchCount } from "@/server/pitches";
import { requirePageAdmin } from "@/server/page-auth";
import Link from "next/link";
import { OpsModules, OpsSearch, OpsSidebar } from "./ops-nav";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

// Super Admin area (canvas 39, 40). Every page here requires a signed-in Super Admin; actions re-check on the server.
export default async function OpsLayout({ children }: { children: ReactNode }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  // New speaker pitches show as a count beside the menu entry; a failed count must never break the page.
  const [pitches, favourites] = await Promise.all([newPitchCount(me).catch(() => 0), listFavourites(me.id).catch(() => [])]);
  return (
    <ToastProvider>
      <AuthWatcher />
      <div className="one-shell">
      <header className="ops-header">
        <div className="one-brand">
          <Image src="/brand/dos-club-logo.png" alt="Descience Open Source Club" width={100} height={30} priority />
          <span className="one-tag">ONE</span>
        </div>
        <OpsModules />
        <div className="ops-right">
        <OpsSearch />
        <Link href="/pitches" className="ops-bell" aria-label={pitches > 0 ? `${pitches} new speaker pitches` : "Notifications"}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
          {pitches > 0 && <span className="ops-bell-n">{pitches}</span>}
        </Link>
        <div className="one-app-user">
          <div className="one-app-who">
            <div>{me.name}</div>
            <div className="one-mono one-muted">Super Admin</div>
          </div>
          <span className="one-avatar" aria-hidden="true">{initials(me.name)}</span>
        </div>
        </div>
      </header>
      <div className="ops-body">
        <OpsSidebar badges={{ "/pitches": pitches }} favourites={favourites} />
        <main className="ops-main">{children}</main>
      </div>
      </div>
    </ToastProvider>
  );
}
