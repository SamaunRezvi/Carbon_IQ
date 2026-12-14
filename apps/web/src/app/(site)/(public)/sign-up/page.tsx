import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { GoogleButton } from "@/components/site/google-button";
import { LanguageSwitch } from "@/components/site/language-switch";
import { ActionForm } from "@/components/workspace/action-form";
import { TextField } from "@/components/workspace/fields";
import { landingFor } from "@/lib/home";
import { accountText } from "@/lib/messages/account";
import { passwordText } from "@/lib/messages/password";
import { googleConfig } from "@/lib/server/google";
import { requestLocale } from "@/lib/server/locale";
import { sessionAccount } from "@/lib/server/session";
import { signUpAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create your account" };

export default async function SignUp() {
  const signedIn = await sessionAccount();
  if (signedIn !== null) redirect(landingFor(signedIn.roles, signedIn.mustChangePassword === true));
  const locale = await requestLocale();
  const t = passwordText(locale);
  const a = accountText(locale);
  const ready = googleConfig() !== null;

  return (
    <div lang={locale} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <div className="flex justify-end">
        <LanguageSwitch locale={locale} back="/sign-up" />
      </div>
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">{t.signUpTitle}</h1>
        <p className="mt-2 text-muted-foreground">{t.signUpLead}</p>
      </div>
      <Card className="gap-4 p-6">
        {ready && (
          <>
            <GoogleButton href="/api/auth/google?next=/account" label={a.google} />
            <p className="text-center text-sm text-muted-foreground">{t.or}</p>
          </>
        )}
        <ActionForm action={signUpAction} submit={t.signUpButton} working={t.creating} wide>
          <TextField name="name" label={t.nameLabel} autoComplete="name" />
          <TextField name="email" label={t.emailLabel} type="email" autoComplete="email" />
          <TextField
            name="password"
            label={t.passwordLabel}
            type="password"
            autoComplete="new-password"
            hint={t.passwordHint}
          />
          <TextField
            name="confirm"
            label={t.confirmLabel}
            type="password"
            autoComplete="new-password"
          />
        </ActionForm>
        <p className="text-sm text-muted-foreground">{a.whoSelf}</p>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        {t.haveAccount}{" "}
        <Link href="/sign-in" className="font-medium text-primary underline underline-offset-2">
          {t.signInLink}
        </Link>
      </p>
    </div>
  );
}
