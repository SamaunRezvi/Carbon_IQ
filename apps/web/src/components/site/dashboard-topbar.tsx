"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronDown, Home, LayoutDashboard, LogOut, Menu, UserPen, UserRound } from "lucide-react";
import { signOutAction } from "@/app/(site)/(public)/account/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { UserAvatar } from "./user-avatar";
import { DashboardSidebar } from "./dashboard-sidebar";
import type { Locale } from "@/lib/i18n";
import { roleName, shellText } from "@/lib/messages/shell";
import { ROLES, type RoleKey } from "@/lib/site-roles";

export function DashboardTopbar({
  role,
  mode,
  roles,
  name,
  photo,
  locale,
  languageSwitch,
}: {
  readonly role: RoleKey;
  /** Signed in with this role, a test identity, or read only. */
  readonly mode: "signed-in" | "test" | "read-only";
  /** The workspaces this person may open. Others are not listed. */
  readonly roles: readonly RoleKey[];
  /** The signed-in person, whatever the workspace. */
  readonly name: string | null;
  readonly photo: string | null;
  readonly locale: Locale;
  /** The language button, made on the server because it sends a form. */
  readonly languageSwitch: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const t = shellText(locale);
  const label = (key: RoleKey): string => roleName(locale, key, ROLES[key].label);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b bg-background px-4 sm:px-6">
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

      <div className="hidden text-sm font-medium text-muted-foreground lg:block">
        {label(role)} ({t.workspace})
      </div>

      <div className="flex min-w-0 items-center gap-2">
        {languageSwitch}
        <Badge variant="outline" className="hidden sm:inline-flex">
          {mode === "signed-in" ? t.signedIn : mode === "test" ? t.testIdentity : t.readOnly}
        </Badge>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              {name !== null && <UserAvatar name={name} photo={photo} />}
              <div className="hidden text-right sm:block">
                <p className="max-w-40 truncate text-sm font-medium">{name ?? label(role)}</p>
                <Badge variant="secondary" className="mt-0.5 max-w-40 truncate">
                  {label(role)}
                </Badge>
              </div>
              <span className="sr-only sm:hidden">{label(role)}</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-2rem)]" sideOffset={8}>
            <div className="space-y-1 px-2 py-2">
              {name !== null && <p className="truncate text-sm font-semibold">{name}</p>}
              <Badge variant="secondary">{label(role)}</Badge>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
              <Link href={`/dashboard/${role}`}>
                <LayoutDashboard aria-hidden="true" /> {t.dashboard}
              </Link>
            </DropdownMenuItem>
            {name !== null && (
              <>
                <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
                  <Link href={`/dashboard/${role}/profile`}>
                    <UserPen aria-hidden="true" /> {t.updateProfile}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
                  <Link href="/account">
                    <UserRound aria-hidden="true" /> {t.myAccount}
                  </Link>
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
              <Link href="/">
                <Home aria-hidden="true" /> {t.home}
              </Link>
            </DropdownMenuItem>
            {roles.length > 1 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{t.switchRole}</DropdownMenuLabel>
                {roles.map((key) => (
                  <DropdownMenuItem key={key} asChild className="min-h-10 cursor-pointer">
                    <Link href={`/dashboard/${key}`}>{label(key)}</Link>
                  </DropdownMenuItem>
                ))}
              </>
            )}
            <DropdownMenuSeparator />
            {name === null ? (
              <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
                <Link href={`/sign-in?next=/dashboard/${role}`}>
                  <UserRound aria-hidden="true" /> {t.signIn}
                </Link>
              </DropdownMenuItem>
            ) : (
              <form action={signOutAction}>
                <DropdownMenuItem
                  asChild
                  className="min-h-10 w-full cursor-pointer text-destructive focus:text-destructive"
                >
                  <button type="submit">
                    <LogOut aria-hidden="true" /> {t.signOut}
                  </button>
                </DropdownMenuItem>
              </form>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
