import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ActionForm } from "@/components/workspace/action-form";
import { TextField } from "@/components/workspace/fields";
import { passwordText } from "@/lib/messages/password";
import { GoogleButton } from "@/components/site/google-button";
import { LanguageSwitch } from "@/components/site/language-switch";
import { isLocale } from "@/lib/i18n";
import { accountText, isSignInError } from "@/lib/messages/account";
import { landingFor } from "@/lib/home";
import { googleConfig, safeNext } from "@/lib/server/google";
import { testRolesEnabled } from "@/lib/server/identity";
import { requestLocale } from "@/lib/server/locale";
import { sessionAccount } from "@/lib/server/session";
import { passwordSignInAction } from "./actions";
import { ROLE_KEYS, ROLES } from "@/lib/site-roles";

export const dynamic = "force-dynamic";

interface Props {
  readonly searchParams: Promise<{
    mode?: string;
    error?: string;
    next?: string;
    lang?: string;
    notice?: string;
  }>;
}

export default async function SignIn({ searchParams }: Props) {
  const { mode, error, next, lang, notice } = await searchParams;
  if (mode === "up") redirect("/sign-up");
  const signedIn = await sessionAccount();
  if (signedIn !== null) redirect(landingFor(signedIn.roles, signedIn.mustChangePassword === true));
  const locale = isLocale(lang) ? lang : await requestLocale();
  const t = accountText(locale);
  const p = passwordText(locale);
  const ready = googleConfig() !== null;
  const testing = testRolesEnabled();
  const start = `/api/auth/google?next=${encodeURIComponent(safeNext(next))}`;

  return (
    <div lang={locale} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <div className="flex justify-end">
        <LanguageSwitch locale={locale} back="/sign-in" />
      </div>
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">{t.signInTitle}</h1>
        <p className="mt-2 text-muted-foreground">{p.signInLead}</p>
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

      {notice === "password" || notice === "reset" ? (
        <div
          role="status"
          className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground"
        >
          {notice === "reset" ? p.noticeReset : p.noticePassword}
        </div>
      ) : null}

      <Card className="gap-4 p-6">
        <ActionForm
          action={passwordSignInAction}
          submit={p.signInButton}
          working={p.signingIn}
          wide
        >
          <input type="hidden" name="next" value={safeNext(next)} />
          <TextField name="email" label={p.emailLabel} type="email" autoComplete="username" />
          <TextField
            name="password"
            label={p.passwordLabel}
            type="password"
            autoComplete="current-password"
            aside={
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-primary underline-offset-2 hover:underline"
              >
                {p.forgotLink}
              </Link>
            }
          />
        </ActionForm>
        {ready ? (
          <>
            <p className="text-center text-sm text-muted-foreground">{p.or}</p>
            <GoogleButton href={start} label={t.google} />
          </>
        ) : null}
        <div className="space-y-2 text-sm text-muted-foreground">
          <h2 className="font-medium text-foreground">{t.whoTitle}</h2>
          <p>{t.whoSelf}</p>
          <p>{t.whoTrusted}</p>
        </div>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        {p.newHere}{" "}
        <Link href="/sign-up" className="font-medium text-primary underline underline-offset-2">
          {p.createLink}
        </Link>
      </p>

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
