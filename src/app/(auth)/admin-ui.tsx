import Image from "next/image";
import type { ReactNode } from "react";
import { OneFooter } from "../(sign-in)/ui";

/** Frame for the private admin pages (canvas 15, 16, 17, 18, 22): brand header, the card centred both ways, footer. */
export function AdminAuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="one-shell">
      <header className="one-header">
        <div className="one-brand">
          <Image src="/brand/dos-club-logo.png" alt="Descience Open Source Club" width={133} height={40} priority />
          <span className="one-tag">ONE</span>
        </div>
      </header>
      <main className="one-center">{children}</main>
      <OneFooter />
    </div>
  );
}
