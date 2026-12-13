import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleAlert, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GoogleButton } from "@/components/site/google-button";
import { LanguageSwitch } from "@/components/site/language-switch";
import { isLocale } from "@/lib/i18n";
import { accountText, isSignInError } from "@/lib/messages/account";
import { googleConfig, safeNext } from "@/lib/server/google";
import { testRolesEnabled } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { sessionAccount } from "@/lib/server/session";
import { ROLE_KEYS, ROLES } from "@/lib/site-roles";

export const dynamic = "force-dynamic";

interface Props {
  readonly searchParams: Promise<{ mode?: string; error?: string; next?: string; lang?: string }>;
}

export default async function SignIn({ searchParams }: Props) {
  const { mode, error, next, lang } = await searchParams;
  if ((await sessionAccount()) !== null) redirect("/account");
  const locale = isLocale(lang) ? lang : await requestLocale();
  const t = accountText(locale);
  const ready = googleConfig() !== null;
  const testing = testRolesEnabled();
  const start = `/api/auth/google?next=${encodeURIComponent(safeNext(next))}`;
  const here = `/sign-in${mode === "up" ? "?mode=up" : ""}`;

  return (
    <div lang={locale} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <div className="flex justify-end">
        <LanguageSwitch locale={locale} back={here} />
      </div>
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          {mode === "up" ? t.signUpTitle : t.signInTitle}
        </h1>
        <p className="mt-2 text-muted-foreground">{t.signInLead}</p>
      </div>

      {isSignInError(error) && (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{t.errors[error]}</p>
        </div>
      )}

      <Card className="gap-4 p-6">
        {ready ? (
          <GoogleButton href={start} label={t.google} />
        ) : (
          <div className="flex gap-2 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{t.notConfigured}</p>
          </div>
        )}
        <div className="space-y-2 text-sm text-muted-foreground">
          <h2 className="font-medium text-foreground">{t.whoTitle}</h2>
          <p>{t.whoSelf}</p>
          <p>{t.whoTrusted}</p>
        </div>
      </Card>

      {testing && (
        <Card className="gap-4 p-6">
          <div>
            <h2 className="text-lg font-semibold">{t.testTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.testLead}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2" lang="en">
            {ROLE_KEYS.map((key) => (
              <Button key={key} variant="outline" asChild>
                <Link href={`/dashboard/${key}`}>{ROLES[key].label}</Link>
              </Button>
            ))}
          </div>
        </Card>
      )}

      <p className="text-center text-sm text-muted-foreground">{t.browse}</p>
    </div>
  );
}
