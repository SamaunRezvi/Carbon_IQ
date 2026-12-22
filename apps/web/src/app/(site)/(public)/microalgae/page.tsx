import type { Metadata } from "next";
import { Info } from "lucide-react";
import { MicroalgaeCalculator } from "@/components/MicroalgaeCalculator";
import { tx } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

export const metadata: Metadata = { title: "Microalgae" };

export default async function MicroalgaePage() {
  const tr = tx(await requestLocale());
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{tr("Microalgae")}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          {tr(
            "A way to turn the dry biomass of a microalgae culture into the carbon dioxide it took up, from numbers you measure yourself.",
          )}
        </p>
      </div>
      <div className="flex gap-2 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {tr(
            "This is a mass balance: dry biomass, times its carbon share, times 44/12 for carbon dioxide. It needs a weighed biomass and an elemental analysis. This platform has no microalgae sensors or survey data, so it does not measure a culture and it does not make credits. The method is the standard one for photobioreactors; it has not yet been checked against a named primary paper here.",
          )}
        </p>
      </div>
      <MicroalgaeCalculator />
    </div>
  );
}
