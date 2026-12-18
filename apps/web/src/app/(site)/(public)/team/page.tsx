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
    <div lang={locale} className="mx-auto max-w-6xl space-y-14 px-4 py-14 sm:px-6 lg:px-8">
      <header className="max-w-3xl space-y-3">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">{tr("Team")}</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {tr("The people behind C6·BD")}
        </h1>
        <p className="text-lg text-muted-foreground">
          {tr("The faculty supervisors and the student team behind the platform.")}
        </p>
      </header>

      <section aria-labelledby="supervisors" className="space-y-6">
        <h2 id="supervisors" className="text-xl font-semibold">
          {tr("Faculty Supervisors")}
        </h2>
        <TeamGrid
          people={SUPERVISORS.map((p) => view(p, tr))}
          labels={labels}
          className="grid gap-6 sm:grid-cols-2 lg:max-w-3xl"
        />
      </section>

      <section aria-labelledby="students" className="space-y-6">
        <h2 id="students" className="text-xl font-semibold">
          {tr("Student Team")}
        </h2>
        <TeamGrid
          people={STUDENTS.map((p) => view(p, tr))}
          labels={labels}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        />
      </section>
    </div>
  );
}
