"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home } from "lucide-react";
import { Logo } from "./logo";
import type { Locale } from "@/lib/i18n";
import { navName, shellText } from "@/lib/messages/shell";
import { ROLES, profileNav, type RoleKey } from "@/lib/site-roles";

export function DashboardSidebar({
  role,
  locale,
  onNavigate,
}: {
  readonly role: RoleKey;
  readonly locale: Locale;
  readonly onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const t = shellText(locale);

  return (
    <div
      className="flex min-h-full flex-col gap-6 bg-sidebar p-5 text-sidebar-foreground"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) onNavigate?.();
      }}
    >
      <Logo tone="dark" compact />
      <nav className="flex flex-1 flex-col gap-1" aria-label={t.menuLabel}>
        {[...ROLES[role].nav, profileNav(role)].map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
              }`}
            >
              <item.icon className="h-4 w-4" />
              {navName(locale, item.label)}
            </Link>
          );
        })}
      </nav>
      <Link
        href="/"
        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
      >
        <Home className="h-4 w-4" />
        {t.home}
      </Link>
    </div>
  );
}
