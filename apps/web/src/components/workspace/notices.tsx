import Link from "next/link";
import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { tx } from "@/lib/messages/workspace";
import type { OUTCOME_TEXT } from "@/lib/server/db";
import { requestLocale } from "@/lib/server/locale";

export function Notice({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex gap-2 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export async function DatabaseNotice({ reason }: { readonly reason: keyof typeof OUTCOME_TEXT }) {
  const tr = tx(await requestLocale());
  const text = {
    missing: tr("No database is connected to this deployment."),
    not_migrated: tr(
      "The database is connected but its tables are not set up yet. They are created on the next deploy.",
    ),
    unreachable: tr("The database did not answer. Try again in a minute."),
  } satisfies Record<keyof typeof OUTCOME_TEXT, string>;
  return (
    <Card className="p-6">
      <Notice>{text[reason]}</Notice>
    </Card>
  );
}

export async function ReadOnlyNotice({
  role,
  signedIn,
}: {
  readonly role: string;
  readonly signedIn: boolean;
}) {
  const tr = tx(await requestLocale());
  return (
    <Notice>
      {signedIn ? (
        <>
          {tr("Your account does not have the {role} role, so this workspace is read only.", {
            role,
          })}{" "}
          <Link href="/account" className="font-medium underline underline-offset-2">
            {tr("See your account")}
          </Link>
          .
        </>
      ) : (
        <>
          {tr(
            "You are not signed in, so this workspace is read only. Every figure below comes from the database.",
          )}{" "}
          <Link href="/sign-in" className="font-medium underline underline-offset-2">
            {tr("Sign in")}
          </Link>
          .
        </>
      )}
    </Notice>
  );
}

export function Section({
  title,
  note,
  children,
  id,
}: {
  readonly title: string;
  readonly note?: string | undefined;
  readonly children: ReactNode;
  readonly id?: string;
}) {
  return (
    <Card className="gap-4 p-6" id={id}>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {note !== undefined && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </Card>
  );
}
