import Link from "next/link";
import { Mail, MapPin, Users } from "lucide-react";
import { Logo } from "./logo";
import { requestLocale } from "@/lib/server/locale";
import { tx, type Tr } from "@/lib/messages/workspace";

const quick = (tr: Tr) =>
  [
    { href: "/", label: tr("Home") },
    { href: "/twin", label: tr("Plot twin") },
    { href: "/map", label: tr("Map") },
    { href: "/assistant", label: tr("Assistant") },
    { href: "/ai", label: tr("AI in C6·BD") },
    { href: "/tour", label: tr("Tour") },
  ] as const;

const records = (tr: Tr) =>
  [
    { href: "/estimates", label: tr("Estimates") },
    { href: "/forecast", label: tr("Carbon forecast") },
    { href: "/unlock", label: tr("Field plan") },
    { href: "/storms", label: tr("Storm exposure") },
    { href: "/ledger", label: tr("Ledger") },
    { href: "/simulator", label: tr("Simulator") },
    { href: "/emissions", label: tr("Emissions") },
    { href: "/microalgae", label: tr("Microalgae") },
    { href: "/analytics", label: tr("Analytics") },
  ] as const;

const legal = (tr: Tr) =>
  [
    { href: "/privacy", label: tr("Privacy policy") },
    { href: "/terms", label: tr("Terms of service") },
  ] as const;

// Taller on phones so a thumb can pick one link out of a list.
const LINK =
  "inline-block text-sm text-sidebar-foreground/70 hover:text-sidebar-primary max-sm:py-3";
const HEAD = "mb-4 text-sm font-semibold uppercase tracking-wide text-sidebar-foreground/90";

export async function Footer() {
  const tr = tx(await requestLocale());
  return (
    <footer className="border-t bg-sidebar text-sidebar-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="space-y-3">
          <Logo tone="dark" wrap />
          <p className="text-sm text-sidebar-foreground/70">
            {tr(
              "Carbon credits for Bangladesh, built from surveyed plots and counted at the lower bound.",
            )}
          </p>
        </div>

        <div>
          <h3 className={HEAD}>{tr("Quick links")}</h3>
          <ul className="space-y-2 max-sm:space-y-0">
            {quick(tr).map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={LINK}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className={HEAD}>{tr("Data and method")}</h3>
          <ul className="space-y-2 max-sm:space-y-0">
            {records(tr).map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={LINK}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className={HEAD}>{tr("Contact")}</h3>
          <ul className="space-y-3 text-sm text-sidebar-foreground/70">
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0" />
              <a
                href="mailto:samaunrezvi9@gmail.com"
                className="underline-offset-2 hover:underline"
              >
                samaunrezvi9@gmail.com
              </a>
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0" />
              {tr("Bangladesh")}
            </li>
            <li className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0" />
              <Link
                href="/team"
                className="inline-block underline-offset-2 hover:text-sidebar-primary hover:underline max-sm:py-2"
              >
                {tr("Our team")}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Extra room below on phones so the floating assistant button does not cover the links. */}
      <div className="border-t border-sidebar-border px-4 pt-5 pb-24 text-center sm:pb-5 text-xs text-sidebar-foreground/60 sm:px-6 lg:px-8">
        <p className="mb-1 flex justify-center gap-6 sm:mb-3">
          {legal(tr).map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="inline-block underline underline-offset-2 hover:text-sidebar-primary max-sm:py-3"
            >
              {l.label}
            </Link>
          ))}
        </p>
        <p>
          &copy; {new Date().getFullYear()}{" "}
          <Link href="/team" className="font-medium hover:text-sidebar-primary hover:underline">
            C6&middot;BD
          </Link>
          . {tr("All rights reserved.")}
        </p>
      </div>
    </footer>
  );
}
