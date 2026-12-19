"use client";

import { Languages } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale } from "@/components/i18n/tr-provider";
import { setLanguageAction } from "@/app/(site)/(public)/account/actions";
import { Button } from "@/components/ui/button";
import { LANGUAGE_NAME, type Locale } from "@/lib/i18n";

/** Switches the language and comes back to the same page, with its query kept. */
export function LanguageButton() {
  const locale = useLocale();
  const path = usePathname();
  const query = useSearchParams().toString();
  const other: Locale = locale === "bn" ? "en" : "bn";
  return (
    <form action={setLanguageAction}>
      <input type="hidden" name="lang" value={other} />
      <input type="hidden" name="back" value={query === "" ? path : `${path}?${query}`} />
      <Button type="submit" variant="outline" size="sm" lang={other} className="max-sm:px-2.5">
        <Languages aria-hidden="true" className="max-sm:hidden" />
        {LANGUAGE_NAME[other]}
      </Button>
    </form>
  );
}
