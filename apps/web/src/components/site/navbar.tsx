"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Suspense } from "react";
import { useTr } from "@/components/i18n/tr-provider";
import { LanguageButton } from "./language-button";
import { Logo } from "./logo";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/twin", label: "Plot twin" },
  { href: "/map", label: "Map" },
  { href: "/assistant", label: "Assistant" },
] as const;

export function Navbar({
  signedIn,
  userArea,
}: {
  /** Known on the server, so the right buttons are in the first paint. */
  readonly signedIn: boolean;
  readonly userArea: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const tr = useTr();
  const words = {
    signIn: tr("Sign in"),
    signUp: tr("Sign up"),
    account: tr("My account"),
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:h-20 sm:px-6 lg:px-8">
        <Logo className="min-w-0 shrink" />

        <nav className="hidden items-center gap-6 xl:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium transition-colors hover:text-primary ${
                pathname === link.href ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {tr(link.label)}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <Suspense fallback={null}>
            <LanguageButton />
          </Suspense>
          <div className="hidden items-center gap-3 xl:flex">
            {signedIn ? null : (
              <>
                <Button variant="ghost" asChild>
                  <Link href="/sign-in">{words.signIn}</Link>
                </Button>
                <Button asChild>
                  <Link href="/sign-up">{words.signUp}</Link>
                </Button>
              </>
            )}
          </div>

          {signedIn && userArea}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild className="xl:hidden">
              <Button variant="ghost" size="icon" aria-label={tr("Open navigation")}>
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-72"
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a")) setOpen(false);
              }}
            >
              <SheetTitle className="sr-only">{tr("Navigation menu")}</SheetTitle>
              <div className="mt-8 flex flex-col gap-6 px-4">
                <nav className="flex flex-col gap-4">
                  {NAV_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`text-base font-medium ${
                        pathname === link.href ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {tr(link.label)}
                    </Link>
                  ))}
                </nav>
                <div className="flex flex-col gap-3 border-t pt-6">
                  {signedIn ? null : (
                    <>
                      <Button variant="outline" asChild>
                        <Link href="/sign-in">{words.signIn}</Link>
                      </Button>
                      <Button asChild>
                        <Link href="/sign-up">{words.signUp}</Link>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
