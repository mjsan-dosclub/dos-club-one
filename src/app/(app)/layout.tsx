import { AuthWatcher } from "@/components/auth-watcher";
import { ToastProvider } from "@/components/toast";
import { requirePageAdmin } from "@/server/page-auth";
import { Nav } from "./nav";
import { OpsFrame } from "../(ops)/ops-frame";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const admin = await requirePageAdmin();
  // A Super Admin sees these pages in the new shell; Admin and Viewer keep the older one (they have no place in the new menu).
  if (admin.role === "SUPER_ADMIN") return <OpsFrame me={admin}>{children}</OpsFrame>;
  return (
    <ToastProvider>
      <AuthWatcher />
      <a href="#main" className="sr-only" style={{ position: "absolute" }}>
        Skip to content
      </a>
      <div className="shell">
        <Nav role={admin.role} name={admin.name} />
        <main id="main" className="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
