"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { tx, type Tr } from "@/lib/messages/workspace";

const LocaleContext = createContext<Locale>("en");

/** Hands the page language to client components, which cannot read the request themselves. */
export function LocaleProvider({
  locale,
  children,
}: {
  readonly locale: Locale;
  readonly children: ReactNode;
}) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** The same translator the server pages use. */
export function useTr(): Tr {
  const locale = useLocale();
  return useMemo(() => tx(locale), [locale]);
}
