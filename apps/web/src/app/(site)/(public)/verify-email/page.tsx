import Link from "next/link";
import { Card } from "@/components/ui/card";
import { ActionForm } from "@/components/workspace/action-form";
import { passwordText } from "@/lib/messages/password";
import { requestLocale } from "@/lib/server/locale";
import { verifyEmailAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm your email" };

interface Props {
  readonly searchParams: Promise<{ token?: string }>;
}

// The link only opens this page; the button confirms. Mail programs that open links on their own
// then cannot use the link up before the person does.
export default async function Verify({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  const locale = await requestLocale();
  const t = passwordText(locale);
  return (
    <div lang={locale} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <h1 className="text-center text-3xl font-bold tracking-tight">{t.verifyTitle}</h1>
      <Card className="gap-4 p-6">
        {token === "" ? (
          <p>{t.badLink}</p>
        ) : (
          <>
            <p className="text-muted-foreground">{t.verifyLead}</p>
            <ActionForm action={verifyEmailAction} submit={t.verifyButton} working={t.saving} wide>
              <input type="hidden" name="token" value={token} />
            </ActionForm>
          </>
        )}
      </Card>
      <p className="text-center text-sm">
        <Link
          href="/account?manage=1"
          className="font-medium text-primary underline underline-offset-2"
        >
          {t.accountPassword}
        </Link>
      </p>
    </div>
  );
}
