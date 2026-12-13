import { Languages } from "lucide-react";
import { setLanguageAction } from "@/app/(site)/(public)/account/actions";
import { Button } from "@/components/ui/button";
import { LANGUAGE_NAME, type Locale } from "@/lib/i18n";

/** One button that switches to the other language and comes back to the same page. */
export function LanguageSwitch({
  locale,
  back,
}: {
  readonly locale: Locale;
  readonly back: string;
}) {
  const other: Locale = locale === "bn" ? "en" : "bn";
  return (
    <form action={setLanguageAction}>
      <input type="hidden" name="lang" value={other} />
      <input type="hidden" name="back" value={back} />
      <Button type="submit" variant="outline" size="sm" lang={other}>
        <Languages aria-hidden="true" />
        {LANGUAGE_NAME[other]}
      </Button>
    </form>
  );
}
