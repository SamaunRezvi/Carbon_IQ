import type { Metadata } from "next";
import { requireSignIn } from "@/lib/server/identity";
import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { BasisBadge } from "@/components/site/bits";
import { EmissionSimulator } from "@/components/EmissionSimulator";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Emission simulator" };

export default async function EmissionsPage() {
  await requireSignIn("/emissions");
  const tr = tx(await requestLocale());
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{tr("Emission Simulator")}</h1>
          <BasisBadge basis="Simulated" />
        </div>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "Three common sources in Bangladesh, a brick kiln, a rice paddy and a factory boiler, set against what a mangrove stand takes up. Change a kiln, a water regime or a fuel and see how the figures and their uncertainty move.",
          )}
        </p>
      </div>

      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {tr(
            "Simulation. Every figure here is worked out from the inputs you set and published factors, nothing is measured and nothing is stored. Where a Bangladesh figure was found it is used; otherwise the international default is used and marked as one. None of it enters a credit. The attack tests are on the",
          )}{" "}
          <Link href="/simulator" className="text-primary underline">
            {tr("attack simulator")}
          </Link>
          .
        </p>
      </div>

      <EmissionSimulator />

      <section className="space-y-2 text-sm text-muted-foreground">
        <h2 className="text-xl font-semibold text-foreground">{tr("Limits")}</h2>
        <p>
          {tr(
            "All figures are Tier 1: activity times a published factor. Each factor is sampled on its own, so links between them are ignored. The amounts you enter are taken as exact, except recorded fuel use in the boiler, which carries the IPCC default of plus or minus 5%. Temperature does not enter the paddy figure, because the Tier 1 method has no term for it. The zig-zag and tunnel kiln figures each come from one report with no range, so their coal use is held fixed. The mangrove figure counts growth only and is not the platform's plot estimate.",
          )}
        </p>
      </section>
    </div>
  );
}
