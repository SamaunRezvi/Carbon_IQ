import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  Bot,
  Calculator,
  ClipboardList,
  FileSearch,
  Factory,
  FlaskConical,
  LayoutDashboard,
  Map as MapIcon,
  ScrollText,
  ShieldCheck,
  Stamp,
  Box,
  Users,
} from "lucide-react";
import { BasisBadge, Split, StatsCard } from "@/components/site/bits";
import { HeroSlider } from "@/components/site/hero-slider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { report, whole } from "@/lib/estimates";
import { SITE_PHOTO } from "@/lib/places";
import { plots } from "@/lib/plots";
import { soldPlots } from "@/lib/server/sold";
import { soldWords } from "@/lib/sold-words";
import { treesOf } from "@/lib/trees";
import { requestLocale } from "@/lib/server/locale";
import { sessionAccount } from "@/lib/server/session";
import { tx, type Tr } from "@/lib/messages/workspace";

const modules = (tr: Tr) =>
  [
    {
      href: "/twin",
      label: tr("Plot twin"),
      desc: tr("Walk through a surveyed plot in 3D"),
      icon: Box,
    },
    { href: "/map", label: tr("Map"), desc: tr("See where the plots are"), icon: MapIcon },
    {
      href: "/estimates",
      label: tr("Estimates"),
      desc: tr("How much carbon each plot may hold"),
      icon: Calculator,
    },
    {
      href: "/analytics",
      label: tr("Analytics"),
      desc: tr("Charts of how reliable the numbers are"),
      icon: LayoutDashboard,
    },
    {
      href: "/ledger",
      label: tr("Ledger"),
      desc: tr("A record of every step that cannot be changed quietly"),
      icon: ScrollText,
    },
    {
      href: "/simulator",
      label: tr("Simulator"),
      desc: tr("Try a what-if on a plot"),
      icon: FlaskConical,
    },
    {
      href: "/emissions",
      label: tr("Emissions"),
      desc: tr("Smoke and gas from kilns, boilers and paddy fields"),
      icon: Factory,
    },
    {
      href: "/assistant",
      label: tr("Assistant"),
      desc: tr("Ask a question in plain words"),
      icon: Bot,
    },
  ] as const;

const steps = (tr: Tr) =>
  [
    {
      icon: ClipboardList,
      title: tr("Survey a plot"),
      desc: tr("A surveyor measures each tree: species, stem diameter and height."),
    },
    {
      icon: Calculator,
      title: tr("Estimate with a bound"),
      desc: tr("A model estimates the plot and says how sure it is. Only the lower bound counts."),
    },
    {
      icon: ShieldCheck,
      title: tr("Auditor verifies"),
      desc: tr("A different person checks the evidence, samples plots, then signs or rejects."),
    },
    {
      icon: Stamp,
      title: tr("Issue and retire"),
      desc: tr("The registry issues a unit once. A buyer retires it and gets a certificate."),
    },
  ] as const;

const trust = (tr: Tr) =>
  [
    {
      icon: ShieldCheck,
      title: tr("Conservative by design"),
      desc: tr("A credit never uses more than the lower bound of its estimate."),
    },
    {
      icon: FileSearch,
      title: tr("Evidence on every figure"),
      desc: tr("Each number says if it was measured, estimated, simulated or drawn."),
    },
    {
      icon: Users,
      title: tr("Separate duties"),
      desc: tr("The person who measures, verifies and issues is never the same person."),
    },
  ] as const;

export default async function PreviewHome() {
  const tr = tx(await requestLocale());
  const sold = await soldPlots();
  const signedIn = await sessionAccount();
  const measured = new Map(plots.features.map((f) => [f.properties.id, f.properties]));
  const surveyed = plots.features.filter((f) => treesOf(f.properties.id).length > 0).length;

  const featured: { id: string; site: string; point: number; lower: number }[] = [];
  for (const p of report.plots) {
    if (!(p.site in SITE_PHOTO)) continue;
    if (featured.filter((f) => f.site === p.site).length >= 2) continue;
    if (treesOf(p.id).length === 0) continue;
    featured.push(p);
  }

  return (
    <div>
      <section className="relative isolate min-h-[32rem] overflow-hidden bg-primary text-primary-foreground sm:min-h-[36rem]">
        <HeroSlider />
        <div className="relative z-10 mx-auto flex min-h-[32rem] max-w-7xl items-center px-4 py-16 sm:min-h-[36rem] sm:px-6 lg:px-8">
          <div className="max-w-xl space-y-6 [text-shadow:0_2px_14px_rgba(0,20,35,0.55)]">
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              {tr("Carbon Credits for Bangladesh That Anyone Can Check")}
            </h1>
            <p className="text-lg text-primary-foreground/80">
              {tr(
                "Every credit starts from a surveyed plot. We estimate it, say how sure we are, and count only the lower bound. Walk the plot in 3D and follow it to the registry.",
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/twin">{tr("Explore Plots")}</Link>
              </Button>
              {signedIn === null && (
                <Button
                  size="lg"
                  variant="outline"
                  className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                  asChild
                >
                  <Link href="/dashboard/landowner">{tr("Become a Project Holder")}</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">{tr("Surveyed Plots")}</h2>
            <p className="mt-2 text-muted-foreground">
              {tr(
                "Real plots from the field survey. The green part is what we count. The tan part is held back to be safe, because an estimate is never exact.",
              )}
            </p>
          </div>
          <Button variant="outline" asChild className="hidden sm:inline-flex">
            <Link href="/map">{tr("View All")}</Link>
          </Button>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => {
            const m = measured.get(p.id);
            const photo = SITE_PHOTO[p.site];
            if (photo === undefined) return null;
            return (
              <Card key={p.id} className="gap-0 p-0">
                <div className="relative aspect-[16/10] w-full bg-muted">
                  <Image
                    src={photo.src}
                    alt={`Mangrove forest at ${photo.place}, Bangladesh`}
                    fill
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                  <span className="absolute right-2 bottom-2 rounded bg-black/55 px-2 py-0.5 text-[0.85rem] text-white">
                    {tr("Photo of the area, not this plot")}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">{p.site}</h3>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {tr("Plot")} <span className="font-mono">{p.id}</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <BasisBadge basis="Estimated" />
                      {sold[p.id] !== undefined && (
                        <span className="rounded-full bg-primary px-2.5 py-0.5 text-sm font-medium text-primary-foreground">
                          {soldWords(tr, sold[p.id] ?? "sold")}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-left text-sm text-muted-foreground">
                    {m?.ageYears != null && <>{tr("{n} years old", { n: m.ageYears })}, </>}
                    {tr("{n} trees measured", { n: treesOf(p.id).length })}
                  </p>
                  <Split
                    estimate={p.point}
                    lower={p.lower}
                    label={tr("Plot {id}: counted part against held back part", { id: p.id })}
                    keptAs={tr("counted")}
                    withheldAs={tr("held back")}
                  />
                  <p className="text-left text-[0.9rem] text-muted-foreground">
                    {tr("Photo:")} {photo.place}, {photo.author},{" "}
                    <a href={photo.page} className="underline" target="_blank" rel="noreferrer">
                      {photo.licence}
                    </a>
                  </p>
                  <Button variant="outline" asChild className="mt-auto">
                    <Link href={`/twin?plot=${p.id}`}>{tr("View Plot")}</Link>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="bg-secondary/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="mb-10 text-center text-3xl font-bold tracking-tight">
            {tr("How C6·BD Works")}
          </h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps(tr).map((step, i) => (
              <div key={step.title} className="relative text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <step.icon className="h-7 w-7" />
                </div>
                <p className="mb-1 text-sm font-semibold text-accent-foreground">
                  {tr("Step {n}", { n: i + 1 })}
                </p>
                <h3 className="mb-2 font-semibold">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="relative aspect-[16/10] overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <Image
              src="/site/plot-3d.webp"
              alt="A surveyed plot rebuilt in 3D, standing between the trees"
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
            <span className="absolute right-2 bottom-2 rounded bg-black/55 px-2 py-0.5 text-[0.85rem] text-white">
              {tr("Rebuilt from measurements. Positions and leaves are drawn.")}
            </span>
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-bold tracking-tight">{tr("Walk Into a Surveyed Plot")}</h2>
            <p className="text-muted-foreground">
              {tr(
                "Every tree in the plot is drawn with the diameter and height the surveyor recorded. Point at a tree to read its numbers, then see what the plot is worth as a credit and how much is held back.",
              )}
            </p>
            <Button size="lg" asChild>
              <Link href="/twin">{tr("Open the Plot Twin")}</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-secondary/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="mb-3 text-center text-3xl font-bold tracking-tight">
            {tr("Where the Platform Stands Today")}
          </h2>
          <p className="mb-10 text-center text-muted-foreground">
            {tr("Real counts. Nothing beyond the estimate exists yet, so nothing is filled in.")}
          </p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatsCard label={tr("Plots surveyed")} value={whole(surveyed)} icon={ClipboardList} />
            <StatsCard
              label={tr("Plots with a bound")}
              value={whole(report.overall.plots)}
              icon={Calculator}
            />
            <StatsCard label={tr("Reviews signed")} value="0" icon={BadgeCheck} />
            <StatsCard label={tr("Units issued")} value="0" icon={Stamp} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="mb-10 text-center text-3xl font-bold tracking-tight">
          {tr("Explore the Platform")}
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {modules(tr).map((m) => (
            <Link key={m.label} href={m.href} className="flex">
              <Card className="flex h-full w-full flex-col items-center gap-3 p-6 text-center transition-colors hover:border-primary">
                <m.icon className="h-8 w-8 text-primary" />
                <span className="font-medium">{m.label}</span>
                <span className="text-sm text-muted-foreground">{m.desc}</span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-secondary/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="mb-10 text-center text-3xl font-bold tracking-tight">{tr("Why C6·BD")}</h2>
          <div className="grid gap-6 sm:grid-cols-3">
            {trust(tr).map((point) => (
              <Card key={point.title} className="flex flex-col items-center gap-3 p-8 text-center">
                <point.icon className="h-9 w-9 text-accent-foreground" />
                <h3 className="font-semibold">{point.title}</h3>
                <p className="text-sm text-muted-foreground">{point.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
