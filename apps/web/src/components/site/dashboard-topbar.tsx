"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, LogOut, Menu, UserRound } from "lucide-react";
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
import { DashboardSidebar } from "./dashboard-sidebar";
import { ROLE_KEYS, ROLES, type RoleKey } from "@/lib/site-roles";

export function DashboardTopbar({
  role,
  mode,
  name,
}: {
  readonly role: RoleKey;
  /** Signed in with this role, a test identity, or read only. */
  readonly mode: "signed-in" | "test" | "read-only";
  /** The signed-in person, whatever the workspace. */
  readonly name: string | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b bg-background px-4 sm:px-6">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild className="lg:hidden">
          <Button variant="ghost" size="icon" aria-label="Open workspace navigation">
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-72 p-0 [&>[data-slot=sheet-close]]:text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
          <DashboardSidebar
            role={role}
            onNavigate={() => {
              setOpen(false);
            }}
          />
        </SheetContent>
      </Sheet>

      <div className="hidden text-sm font-medium text-muted-foreground lg:block">
        {ROLES[role].label} workspace
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <Badge variant="outline" className="hidden sm:inline-flex">
          {mode === "signed-in" ? "Signed in" : mode === "test" ? "Test identity" : "Read only"}
        </Badge>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="text-right">
                <p className="text-xs text-muted-foreground">
                  {mode === "read-only" ? "Viewing as" : "Acting as"}
                </p>
                <p className="max-w-48 truncate text-sm font-medium">{ROLES[role].label}</p>
                <span className="sr-only">, switch role</span>
              </div>
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-2rem)]" sideOffset={8}>
            <DropdownMenuLabel>Switch role</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {ROLE_KEYS.map((key) => (
              <DropdownMenuItem key={key} asChild className="min-h-10 cursor-pointer">
                <Link href={`/dashboard/${key}`}>{ROLES[key].label}</Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {name === null ? (
              <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
                <Link href={`/sign-in?next=/dashboard/${role}`}>
                  <UserRound aria-hidden="true" /> Sign in
                </Link>
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
                  {name}
                </DropdownMenuLabel>
                <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
                  <Link href="/account">
                    <UserRound aria-hidden="true" /> My account
                  </Link>
                </DropdownMenuItem>
                <form action={signOutAction}>
                  <DropdownMenuItem asChild className="min-h-10 w-full cursor-pointer">
                    <button type="submit">
                      <LogOut aria-hidden="true" /> Sign out
                    </button>
                  </DropdownMenuItem>
                </form>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
