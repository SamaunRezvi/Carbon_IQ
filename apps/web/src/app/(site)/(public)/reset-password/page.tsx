import Link from "next/link";
import { Card } from "@/components/ui/card";
import { LanguageSwitch } from "@/components/site/language-switch";
import { ActionForm } from "@/components/workspace/action-form";
import { TextField } from "@/components/workspace/fields";
import { passwordText } from "@/lib/messages/password";
import { requestLocale } from "@/lib/server/locale";
import { resetPasswordAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Choose a new password" };

interface Props {
  readonly searchParams: Promise<{ token?: string }>;
}

export default async function Reset({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  const locale = await requestLocale();
  const t = passwordText(locale);
  return (
    <div lang={locale} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <div className="flex justify-end">
        <LanguageSwitch locale={locale} back="/forgot-password" />
      </div>
      <h1 className="text-center text-3xl font-bold tracking-tight">{t.resetTitle}</h1>
      <Card className="gap-4 p-6">
        {token === "" ? (
          <p>
            {t.badLink}{" "}
            <Link
              href="/forgot-password"
              className="font-medium text-primary underline underline-offset-2"
            >
              {t.forgotTitle}
            </Link>
          </p>
        ) : (
          <ActionForm action={resetPasswordAction} submit={t.resetButton} working={t.saving} wide>
            <input type="hidden" name="token" value={token} />
            <TextField
              name="password"
              label={t.newLabel}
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
        )}
      </Card>
    </div>
  );
}
