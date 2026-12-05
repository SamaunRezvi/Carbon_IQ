import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "C6·71: Evidence for Bangladesh's Carbon Future", template: "%s | C6·71" },
  description: "Evidence-backed, conservative carbon credits for Bangladesh.",
  robots: { index: false, follow: false },
};

export default function SiteLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
