import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/components/i18n/tr-provider";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "C6·71: Evidence for Bangladesh's Carbon Future", template: "%s | C6·71" },
  description: "Evidence-backed, conservative carbon credits for Bangladesh.",
  robots: { index: false, follow: false },
};

export default async function SiteLayout({ children }: { readonly children: ReactNode }) {
  const locale = await requestLocale();
  const tr = tx(locale);
  return (
    <html lang={locale}>
      <body className="font-sans antialiased">
        <a
          href="#main"
          className="fixed top-3 left-3 z-[100] -translate-y-[200%] rounded-md bg-background px-4 py-2 text-sm font-medium text-foreground shadow transition-transform focus:translate-y-0 focus:ring-2 focus:ring-ring focus:outline-none motion-reduce:transition-none"
        >
          {tr("Skip to content")}
        </a>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
