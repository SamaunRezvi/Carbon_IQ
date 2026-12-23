import Image from "next/image";
import { COUNTRY_NAME } from "@/components/site/flags";
import { TeamGrid, type PersonView } from "@/components/site/team-grid";
import { INSTITUTION, STUDENTS, SUPERVISORS, type Person } from "@/lib/team";
import { requestLocale } from "@/lib/server/locale";
import { tx, type Tr } from "@/lib/messages/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team" };

const view = (p: Person, tr: Tr): PersonView => ({
  name: p.name,
  role: tr(p.role),
  ...(p.designation !== undefined ? { designation: tr(p.designation) } : {}),
  lines:
    p.unit !== undefined ? [tr(p.unit), tr(INSTITUTION)] : p.note !== undefined ? [tr(p.note)] : [],
  photo: p.photo,
  country: p.country,
  countryLabel: tr(COUNTRY_NAME[p.country]),
});

export default async function Team() {
  const locale = await requestLocale();
  const tr = tx(locale);
  const labels = {
    open: tr("Open profile"),
    close: tr("Close"),
    previous: tr("Previous person"),
    next: tr("Next person"),
  };
  return (
    <div lang={locale} className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 lg:px-8">
      <header className="relative isolate overflow-hidden rounded-3xl text-white shadow-xl">
        <Image
          src="/site/team-hero.webp"
          alt=""
          fill
          preload
          sizes="(min-width: 1152px) 1152px, 100vw"
          className="-z-20 object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-emerald-950/95 via-emerald-950/75 to-emerald-950/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-black/60 to-transparent"
        />
        <div className="relative flex min-h-[22rem] max-w-3xl flex-col justify-center gap-4 px-6 py-16 sm:min-h-[26rem] sm:px-12 sm:py-24">
          <p className="w-fit rounded-full border border-white/40 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest backdrop-blur">
            {tr("Team")}
          </p>
          <h1 className="text-4xl font-bold tracking-tight drop-shadow sm:text-6xl">
            {tr("The people behind C6·BD")}
          </h1>
          <span aria-hidden="true" className="h-1 w-16 rounded bg-emerald-300" />
          <p className="max-w-2xl text-lg text-white/90">
            {tr("The faculty supervisors and the student team behind the platform.")}
          </p>
        </div>
        <p className="absolute bottom-2 right-4 text-[11px] text-white/85">
          {tr("Photo:")} Syed Sajidul Islam, CC BY-SA 4.0
        </p>
      </header>

      <section aria-labelledby="supervisors" className="space-y-6">
        <div className="flex items-center gap-4">
          <h2 id="supervisors" className="text-2xl font-bold tracking-tight">
            {tr("Faculty Supervisors")}
          </h2>
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>
        <TeamGrid
          people={SUPERVISORS.map((p) => view(p, tr))}
          labels={labels}
          className="grid gap-6 sm:grid-cols-2 lg:max-w-3xl"
        />
      </section>

      <section aria-labelledby="students" className="space-y-6">
        <div className="flex items-center gap-4">
          <h2 id="students" className="text-2xl font-bold tracking-tight">
            {tr("Student Team")}
          </h2>
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>
        <TeamGrid
          people={STUDENTS.map((p) => view(p, tr))}
          labels={labels}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        />
      </section>
    </div>
  );
}
