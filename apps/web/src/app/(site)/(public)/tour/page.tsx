import type { Metadata } from "next";
import Link from "next/link";
import {
  Bot,
  Box,
  Brain,
  Link2,
  ListChecks,
  MapPin,
  ShieldAlert,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { BasisBadge, type Basis } from "@/components/site/bits";
import { Card } from "@/components/ui/card";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Tour" };

interface Stop {
  readonly href: string;
  readonly icon: LucideIcon;
  readonly title: string;
  readonly basis: Basis | null;
  readonly see: string;
  readonly trust: string;
  readonly signIn: boolean;
}

// In the order a figure travels: from a surveyed plot to a record anyone can check.
const STOPS: readonly Stop[] = [
  {
    href: "/map",
    icon: MapPin,
    title: "Surveyed plots",
    basis: "Measured",
    see: "Every plot on the map was surveyed in the field and published with its source.",
    trust: "The data set, its authors and its licence are named on the map.",
    signIn: false,
  },
  {
    href: "/twin",
    icon: Box,
    title: "Plot twin",
    basis: "Measured",
    see: "One plot in 3D, drawn from its measured stems, with soil cores and a walk through it.",
    trust: "The evidence view shows only measured stems and the row each one came from.",
    signIn: false,
  },
  {
    href: "/estimates",
    icon: Brain,
    title: "Estimate and lower bound",
    basis: "Estimated",
    see: "A random forest estimates each plot and gives a lower bound. A credit uses the lower bound only.",
    trust:
      "Tested with each site left out. Sites where the bound held too rarely are named and kept out of sale.",
    signIn: false,
  },
  {
    href: "/forecast",
    icon: TrendingUp,
    title: "Carbon forecast",
    basis: "Indicative",
    see: "How the credit of each site could grow over 20 years along the published growth curve.",
    trust: "Every assumption is written under the table, and nothing is issued in advance.",
    signIn: false,
  },
  {
    href: "/simulator",
    icon: ShieldAlert,
    title: "Fraud checks",
    basis: "Simulated",
    see: "Fake records are injected and the checks try to catch them.",
    trust:
      "The score is shown with the attacks it missed. Auditors see flagged real records on a review page.",
    signIn: true,
  },
  {
    href: "/ledger",
    icon: Link2,
    title: "Ledger",
    basis: null,
    see: "Each step of a unit is a record linked to the one before it by a hash.",
    trust: "Change one old record and the check fails at that point.",
    signIn: true,
  },
  {
    href: "/assistant",
    icon: Bot,
    title: "Assistant",
    basis: null,
    see: "Ask in Bangla or English about a plot, a site, the forecast or the ledger.",
    trust:
      "Every figure comes from a read-only lookup and is cited. An answer with a figure no lookup gave is blocked.",
    signIn: true,
  },
  {
    href: "/ai",
    icon: ListChecks,
    title: "What is AI here, and what is not",
    basis: null,
    see: "Each AI part, how it was tested and what is not claimed.",
    trust: "The figures on that page are worked out from the same data as the pages above.",
    signIn: false,
  },
];

export default async function TourPage() {
  const tr = tx(await requestLocale());
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{tr("Tour")}</h1>
        <p className="mt-2 text-muted-foreground">
          {tr(
            "Follow one figure from a surveyed plot to a record anyone can check. Each stop says what you will see and why you can trust it.",
          )}
        </p>
      </div>
      <ol className="space-y-4">
        {STOPS.map((s, i) => (
          <li key={s.href}>
            <Card className="gap-2 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <s.icon className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">{tr(s.title)}</h2>
                {s.basis !== null && <BasisBadge basis={s.basis} />}
              </div>
              <p className="text-sm">{tr(s.see)}</p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{tr("Why trust it:")}</span>{" "}
                {tr(s.trust)}
              </p>
              <p className="text-sm">
                <Link href={s.href} className="text-primary underline">
                  {s.signIn ? tr("Open (sign in needed)") : tr("Open")}
                </Link>
              </p>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}
