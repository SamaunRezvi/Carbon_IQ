"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Suspense } from "react";
import { useTr } from "@/components/i18n/tr-provider";
import { LanguageButton } from "./language-button";
import { Logo } from "./logo";
import { UserAvatar } from "./user-avatar";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/twin", label: "Plot twin" },
  { href: "/map", label: "Map" },
  { href: "/assistant", label: "Assistant" },
] as const;

interface Me {
  readonly name: string | null;
  readonly locale: "bn" | "en";
  readonly photo?: string | null;
}

/** Asks who is signed in, so the page itself can stay the same for everyone. */
function useMe(): Me {
  const [me, setMe] = useState<Me>({ name: null, locale: "en" });
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Me>) : null))
      .then((m) => {
        if (m !== null) setMe(m);
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
    };
  }, []);
  return me;
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const me = useMe();
  const tr = useTr();
  const words = {
    signIn: tr("Sign in"),
    signUp: tr("Sign up"),
    account: tr("My account"),
  };
  const signedIn = me.name !== null;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-7xl sm:h-20 items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-6 lg:flex">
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

        <div className="flex items-center gap-2 sm:gap-3">
          <Suspense fallback={null}>
            <LanguageButton />
          </Suspense>
          <div className="hidden items-center gap-3 lg:flex">
            {signedIn ? (
              <Button asChild className="gap-2 pl-2">
                <Link href="/account">
                  <UserAvatar name={me.name} photo={me.photo ?? null} className="h-7 w-7" />
                  {words.account}
                </Link>
              </Button>
            ) : (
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

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild className="lg:hidden">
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
                  {signedIn ? (
                    <Button asChild>
                      <Link href="/account">{words.account}</Link>
                    </Button>
                  ) : (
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
