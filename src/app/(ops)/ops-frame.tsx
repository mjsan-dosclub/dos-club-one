import "@/styles/one.css";
import Image from "next/image";
import type { ReactNode } from "react";
import { AuthWatcher } from "@/components/auth-watcher";
import { ToastProvider } from "@/components/toast";
import { listFavourites } from "@/server/admin-favourites";
import { newPitchCount } from "@/server/pitches";
import type { SessionAdmin } from "@/server/auth/session";
import { counts as notifCounts } from "@/server/admin-notifications";
import { NotifBell } from "./notif-bell";
import { OpsModules, OpsSearch, OpsSidebar } from "./ops-nav";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

// The Super Admin shell (canvas 39, 40): top bar of modules, search, bell, sidebar. Used by the (ops) pages and, for a Super Admin, by the older pages that still live in (app).
export async function OpsFrame({ me, children }: { me: SessionAdmin; children: ReactNode }) {
  // New speaker pitches show as a count beside the menu entry; a failed count must never break the page.
  const [pitches, favourites, bell] = await Promise.all([newPitchCount(me).catch(() => 0), listFavourites(me.id).catch(() => []), notifCounts(me).catch(() => ({ unread: 0, action: 0 }))]);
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
        <NotifBell unread={bell.unread} action={bell.action} />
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
