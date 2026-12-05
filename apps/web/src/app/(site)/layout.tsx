import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Carbon_IQ", template: "%s | Carbon_IQ" },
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
