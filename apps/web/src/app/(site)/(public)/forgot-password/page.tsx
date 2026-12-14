import Link from "next/link";
import { Info } from "lucide-react";
import { Card } from "@/components/ui/card";
import { LanguageSwitch } from "@/components/site/language-switch";
import { ActionForm } from "@/components/workspace/action-form";
import { TextField } from "@/components/workspace/fields";
import { passwordText } from "@/lib/messages/password";
import { requestLocale } from "@/lib/server/locale";
import { mailConfigured } from "@/lib/server/mail";
import { forgotPasswordAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Forgot your password?" };

export default async function Forgot() {
  const locale = await requestLocale();
  const t = passwordText(locale);
  return (
    <div lang={locale} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <div className="flex justify-end">
        <LanguageSwitch locale={locale} back="/forgot-password" />
      </div>
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">{t.forgotTitle}</h1>
        <p className="mt-2 text-muted-foreground">{t.forgotLead}</p>
      </div>
      <Card className="gap-4 p-6">
        {mailConfigured() ? (
          <ActionForm
            action={forgotPasswordAction}
            submit={t.forgotButton}
            working={t.sending}
            wide
          >
            <TextField name="email" label={t.emailLabel} type="email" autoComplete="email" />
          </ActionForm>
        ) : (
          <div className="flex gap-2 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{t.mailOff}</p>
          </div>
        )}
      </Card>
      <p className="text-center text-sm">
        <Link href="/sign-in" className="font-medium text-primary underline underline-offset-2">
          {t.signInLink}
        </Link>
      </p>
    </div>
  );
}
