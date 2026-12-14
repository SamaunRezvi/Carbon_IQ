"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DashboardSidebar } from "./dashboard-sidebar";
import type { Locale } from "@/lib/i18n";
import { roleName, shellText } from "@/lib/messages/shell";
import { ROLES, type RoleKey } from "@/lib/site-roles";

export function DashboardTopbar({
  role,
  mode,
  userArea,
  locale,
  languageSwitch,
}: {
  readonly role: RoleKey;
  /** Signed in with this role, a test identity, or read only. */
  readonly mode: "signed-in" | "test" | "read-only";
  /** The bell and the account menu, drawn on the server. Null when nobody is signed in. */
  readonly userArea: ReactNode;
  readonly locale: Locale;
  /** The language button, made on the server because it sends a form. */
  readonly languageSwitch: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const t = shellText(locale);
  const label = (key: RoleKey): string => roleName(locale, key, ROLES[key].label);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background px-4 sm:px-6">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild className="lg:hidden">
          <Button variant="ghost" size="icon" aria-label={t.openMenu}>
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-72 p-0 [&>[data-slot=sheet-close]]:text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">{t.menu}</SheetTitle>
          <DashboardSidebar
            role={role}
            locale={locale}
            onNavigate={() => {
              setOpen(false);
            }}
          />
        </SheetContent>
      </Sheet>

      <div className="hidden min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground 2xl:block">
        {label(role)} ({t.workspace})
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {languageSwitch}
        <Badge variant="outline" className="hidden 2xl:inline-flex">
          {mode === "signed-in" ? t.signedIn : mode === "test" ? t.testIdentity : t.readOnly}
        </Badge>
        {userArea ?? (
          <Button asChild size="sm">
            <Link href={`/sign-in?next=/dashboard/${role}`}>{t.signIn}</Link>
          </Button>
        )}
      </div>
    </header>
  );
}
