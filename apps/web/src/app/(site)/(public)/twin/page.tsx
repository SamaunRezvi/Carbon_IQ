import Link from "next/link";
import { Bot, Box, ChevronRight, Map, PencilLine, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TwinWorkspace } from "@/components/twin/TwinWorkspace";
import { report } from "@/lib/estimates";
import { locationOf, plots } from "@/lib/plots";
import { soilOf } from "@/lib/soil";
import { standHistoryOf } from "@/lib/stand-history";
import { saplingsOf, treesOf } from "@/lib/trees";
import { tx, type Tr } from "@/lib/messages/workspace";
import { isSignedIn, requireSignIn } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { soldPlots } from "@/lib/server/sold";
import { soldWords } from "@/lib/sold-words";

const CONTEXT_LIMIT = 90;
/** The one plot a signed-out visitor may open. Every other plot is for signed-in accounts. */
const SAMPLE_PLOT = "WT5P1SP1";

const tabs = (tr: Tr) =>
  [
    { href: "/map", label: tr("Map"), icon: Map },
    { href: "/twin", label: tr("Plot twin"), icon: Box },
    { href: "/estimates", label: tr("Estimates"), icon: ScrollText },
    { href: "/assistant", label: tr("Assistant"), icon: Bot },
  ] as const;

interface Props {
  readonly searchParams: Promise<{ plot?: string; view?: string }>;
}

export default async function TwinPage({ searchParams }: Props) {
  const tr = tx(await requestLocale());
  const { plot: asked, view } = await searchParams;
  const open = await isSignedIn();
  if (!open && asked !== undefined && asked !== SAMPLE_PLOT) {
    await requireSignIn(`/twin?plot=${encodeURIComponent(asked)}`);
  }
  const sold = await soldPlots();
  const all = plots.features.map((f) => f.properties).filter((p) => treesOf(p.id).length > 0);
  const chosen = all.find((p) => p.id === asked) ?? all.find((p) => p.id === "WT5P1SP1") ?? all[0];
  if (chosen === undefined) return null;

  const trees = treesOf(chosen.id);
  const saplings = saplingsOf(chosen.id);
  const context = all
    .filter((p) => p.site === chosen.site && p.id !== chosen.id)
    .flatMap((p) => treesOf(p.id))
    .slice(0, CONTEXT_LIMIT);
  const estimate = report.plots.find((p) => p.id === chosen.id) ?? null;
  const choices = open ? all : all.filter((p) => p.id === SAMPLE_PLOT);
  const sites = [...new Set(choices.map((p) => p.site))].sort();

  return (
    <div className="mx-auto max-w-[96rem] px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
      <nav
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground"
        aria-label={tr("Breadcrumb")}
      >
        <Link href="/" className="hover:text-primary">
          {tr("Home")}
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span>{tr("Plot twin")}</span>
        <ChevronRight className="h-4 w-4" />
        <span className="font-mono text-foreground">{chosen.id}</span>
      </nav>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-accent-foreground/70">{chosen.site}</p>
          <h1 className="text-3xl font-bold tracking-tight">
            {tr("Plot {id}", { id: chosen.id })}
            {sold[chosen.id] !== undefined && (
              <span className="ml-3 align-middle rounded-full bg-primary px-3 py-0.5 text-base font-medium text-primary-foreground">
                {soldWords(tr, sold[chosen.id] ?? "sold")}
              </span>
            )}
          </h1>
        </div>
        <form method="get" className="flex flex-wrap items-center gap-2">
          <label className="text-sm text-muted-foreground" htmlFor="plot">
            {tr("Plot")}
          </label>
          <select
            id="plot"
            name="plot"
            defaultValue={chosen.id}
            className="h-8 rounded-lg border bg-background px-2 text-sm"
          >
            {sites.map((site) => (
              <optgroup key={site} label={site}>
                {choices
                  .filter((p) => p.site === site)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <Button type="submit">{tr("Show")}</Button>
          <Button variant="outline" asChild>
            <Link href="/twin/build">
              <PencilLine />
              {tr("Build your own plot")}
            </Link>
          </Button>
        </form>
        {!open && (
          <p className="w-full text-sm text-muted-foreground sm:text-right">
            <Link href="/sign-in?next=/twin" className="underline">
              {tr("Sign in")}
            </Link>{" "}
            {tr("to open the other plots and the plot builder.")}
          </p>
        )}
      </div>

      <TwinWorkspace
        plot={{
          id: chosen.id,
          site: chosen.site,
          position: chosen.position,
          location: locationOf(chosen.id),
          ageYears: chosen.ageYears,
          surveyedAt: chosen.surveyedAt,
          structureIndex: chosen.structureIndex,
        }}
        trees={trees}
        saplings={saplings}
        soil={soilOf(chosen.id)}
        history={standHistoryOf(chosen.id)}
        startInEvidence={view === "evidence"}
        context={context}
        estimate={
          estimate === null
            ? null
            : { point: estimate.point, lower: estimate.lower, haircut: estimate.haircut }
        }
        source={{
          title: plots.source.title,
          attribution: plots.source.attribution,
          licence: plots.source.licence,
          version: plots.source.version,
          url: plots.source.url,
        }}
      />

      <nav
        aria-label={tr("Sections")}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-background/95 backdrop-blur lg:hidden"
      >
        {tabs(tr).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={href === "/twin" ? "page" : undefined}
            className={
              href === "/twin"
                ? "flex flex-col items-center gap-1 py-2 text-xs font-medium text-primary"
                : "flex flex-col items-center gap-1 py-2 text-xs text-muted-foreground"
            }
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
