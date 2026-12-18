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
  lines: p.unit !== undefined ? [tr(p.unit), tr(INSTITUTION)] : [],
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
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-emerald-900 px-6 py-14 text-primary-foreground sm:px-12 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-300/25 blur-3xl"
        />
        <div className="relative max-w-3xl space-y-4">
          <p className="inline-block rounded-full border border-white/30 px-3 py-1 text-xs font-semibold uppercase tracking-widest">
            {tr("Team")}
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            {tr("The people behind C6·BD")}
          </h1>
          <p className="max-w-2xl text-lg text-primary-foreground/85">
            {tr("The faculty supervisors and the student team behind the platform.")}
          </p>
        </div>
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
