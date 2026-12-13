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
      <body className="font-sans antialiased">
        <a
          href="#main"
          className="fixed top-3 left-3 z-[100] -translate-y-[200%] rounded-md bg-background px-4 py-2 text-sm font-medium text-foreground shadow transition-transform focus:translate-y-0 focus:ring-2 focus:ring-ring focus:outline-none motion-reduce:transition-none"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
