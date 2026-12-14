"use client";

import Link from "next/link";
import { ChevronDown, Home, LayoutDashboard, LogOut, UserPen, UserRound } from "lucide-react";
import { signOutAction } from "@/app/(site)/(public)/account/actions";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "./user-avatar";

export interface MenuWords {
  readonly dashboard: string;
  readonly updateProfile: string;
  readonly account: string;
  readonly home: string;
  readonly switchRole: string;
  readonly signOut: string;
}

export interface MenuRole {
  readonly key: string;
  readonly label: string;
}

/**
 * The avatar menu, the same on the public pages and inside the workspace: who you are, your role,
 * a way to your dashboard, your profile, the home page and sign out.
 */
export function AccountMenu({
  name,
  photo,
  roleLabel,
  roles,
  dashboardHref,
  profileHref,
  showHome,
  showName,
  words,
}: {
  readonly name: string;
  readonly photo: string | null;
  readonly roleLabel: string | null;
  readonly roles: readonly MenuRole[];
  readonly dashboardHref: string;
  readonly profileHref: string;
  readonly showHome: boolean;
  readonly showName: boolean;
  readonly words: MenuWords;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-1.5 py-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          {showName && (
            <div className="hidden text-right xl:block">
              <p className="max-w-40 truncate text-sm font-medium">{name}</p>
              {roleLabel !== null && (
                <Badge variant="secondary" className="mt-0.5 max-w-40 truncate">
                  {roleLabel}
                </Badge>
              )}
            </div>
          )}
          <UserAvatar name={name} photo={photo} />
          <span className="sr-only">{name}</span>
          {showName && (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-1.5rem)]" sideOffset={8}>
        <div className="space-y-1.5 px-2 py-2">
          <p className="truncate text-sm font-semibold">{name}</p>
          {roleLabel !== null && <Badge variant="secondary">{roleLabel}</Badge>}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
          <Link href={dashboardHref}>
            <LayoutDashboard aria-hidden="true" /> {words.dashboard}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
          <Link href={profileHref}>
            <UserPen aria-hidden="true" /> {words.updateProfile}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
          <Link href="/account?manage=1">
            <UserRound aria-hidden="true" /> {words.account}
          </Link>
        </DropdownMenuItem>
        {showHome && (
          <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
            <Link href="/">
              <Home aria-hidden="true" /> {words.home}
            </Link>
          </DropdownMenuItem>
        )}
        {roles.length > 1 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{words.switchRole}</DropdownMenuLabel>
            {roles.map((r) => (
              <DropdownMenuItem key={r.key} asChild className="min-h-10 cursor-pointer">
                <Link href={`/dashboard/${r.key}`}>{r.label}</Link>
              </DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <form action={signOutAction}>
          <DropdownMenuItem
            asChild
            className="min-h-10 w-full cursor-pointer text-destructive focus:text-destructive"
          >
            <button type="submit">
              <LogOut aria-hidden="true" /> {words.signOut}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
