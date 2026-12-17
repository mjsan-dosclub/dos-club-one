import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

// One font for the whole web app (owner handoff, DC-345). Loaded once here; every screen reads it through --font-app in tokens.css.
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "DOS Club Talent Portal", template: "%s · DOS Club Talent Portal" },
  description: "Admin portal for Descience Open Source Club members",
  robots: { index: false, follow: false },
  icons: { icon: "/brand/dos-club-mark.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={manrope.variable}>
      <body>
        <div className="liquid-bg" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        {children}
      </body>
    </html>
  );
}
