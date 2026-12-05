import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { Logo } from "./logo";

const QUICK = [
  { href: "/", label: "Home" },
  { href: "/twin", label: "Plot twin" },
  { href: "/map", label: "Map" },
  { href: "/assistant", label: "Assistant" },
] as const;

const WORKSPACES = [
  { href: "/dashboard/landowner", label: "Landowner" },
  { href: "/dashboard/auditor", label: "Auditor" },
  { href: "/dashboard/registry", label: "Registry officer" },
  { href: "/dashboard/regulator", label: "Regulator" },
  { href: "/dashboard/buyer", label: "Buyer" },
] as const;

const LINK = "text-sm text-sidebar-foreground/70 hover:text-sidebar-primary";
const HEAD = "mb-4 text-sm font-semibold uppercase tracking-wide text-sidebar-foreground/90";

export function Footer() {
  return (
    <footer className="border-t bg-sidebar text-sidebar-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="space-y-3">
          <Logo className="[&>span:last-child]:text-sidebar-foreground" />
          <p className="text-sm text-sidebar-foreground/70">
            Carbon credits for Bangladesh, built from surveyed plots and counted at the lower bound.
          </p>
        </div>

        <div>
          <h3 className={HEAD}>Quick links</h3>
          <ul className="space-y-2">
            {QUICK.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={LINK}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className={HEAD}>Workspaces</h3>
          <ul className="space-y-2">
            {WORKSPACES.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={LINK}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className={HEAD}>Contact</h3>
          <ul className="space-y-3 text-sm text-sidebar-foreground/70">
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0" />
              Contact details are added when the operating body is named.
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0" />
              Bangladesh
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-sidebar-border px-4 py-5 text-center text-xs text-sidebar-foreground/60 sm:px-6 lg:px-8">
        Survey data: Mohammad Main Uddin and Catherine Lovelock, Figshare 2023, CC BY 4.0. Sky and
        textures: Poly Haven, CC0. Place photos: Wikimedia Commons, credited on each photo. Design
        preview, no login yet.
      </div>
    </footer>
  );
}
