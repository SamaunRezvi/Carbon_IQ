import Image from "next/image";
import { Flag, COUNTRY_NAME } from "@/components/site/flags";
import { INSTITUTION, STUDENTS, SUPERVISORS, type Person } from "@/lib/team";
import { requestLocale } from "@/lib/server/locale";
import { tx, type Tr } from "@/lib/messages/workspace";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team" };

function Card({ p, tr, unit }: { readonly p: Person; readonly tr: Tr; readonly unit?: string }) {
  return (
    <li className="group overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <Image
          src={p.photo}
          alt={p.name}
          width={560}
          height={700}
          sizes="(min-width: 1024px) 22rem, (min-width: 640px) 45vw, 90vw"
          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow-sm">
          <Flag country={p.country} />
          {tr(COUNTRY_NAME[p.country])}
        </span>
      </div>
      <div className="space-y-1 border-t-2 border-primary/70 p-5">
        <h3 className="text-lg font-semibold leading-snug">{p.name}</h3>
        <p className="text-sm font-medium text-primary">{tr(p.role)}</p>
        {unit !== undefined && (
          <p className="text-sm text-muted-foreground">
            {tr(unit)}
            <br />
            {tr(INSTITUTION)}
          </p>
        )}
      </div>
    </li>
  );
}

export default async function Team() {
  const locale = await requestLocale();
  const tr = tx(locale);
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
          {tr("Faculty supervisors")}
        </h2>
        <ul className="grid gap-6 sm:grid-cols-2 lg:max-w-3xl">
          {SUPERVISORS.map((p) => (
            <Card key={p.name} p={p} tr={tr} unit={p.unit} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="students" className="space-y-6">
        <h2 id="students" className="text-xl font-semibold">
          {tr("Student team")}
        </h2>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {STUDENTS.map((p) => (
            <Card key={p.name} p={p} tr={tr} />
          ))}
        </ul>
      </section>
    </div>
  );
}
