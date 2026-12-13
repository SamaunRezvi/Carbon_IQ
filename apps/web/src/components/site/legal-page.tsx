import Link from "next/link";
import { LanguageSwitch } from "@/components/site/language-switch";
import type { Locale } from "@/lib/i18n";
import { legalDoc } from "@/lib/messages/legal";

/** A plain, readable page for the privacy policy or the terms, in the visitor's language. */
export function LegalPage({
  kind,
  locale,
}: {
  readonly kind: "privacy" | "terms";
  readonly locale: Locale;
}) {
  const doc = legalDoc(kind, locale);
  const other = legalDoc(kind === "privacy" ? "terms" : "privacy", locale);
  return (
    <article lang={locale} className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-16">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{doc.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{doc.updated}</p>
        </div>
        <LanguageSwitch locale={locale} back={`/${kind}`} />
      </div>
      <p className="text-lg">{doc.lead}</p>
      {doc.sections.map((s) => (
        <section key={s.title} className="space-y-3">
          <h2 className="text-xl font-semibold">{s.title}</h2>
          {s.body.map((p) => (
            <p key={p} className="leading-relaxed text-muted-foreground">
              {p}
            </p>
          ))}
        </section>
      ))}
      <p>
        <Link
          href={kind === "privacy" ? "/terms" : "/privacy"}
          className="font-medium text-primary underline underline-offset-2"
        >
          {other.title}
        </Link>
      </p>
    </article>
  );
}
