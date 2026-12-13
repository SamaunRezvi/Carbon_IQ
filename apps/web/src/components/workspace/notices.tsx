import Link from "next/link";
import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { OUTCOME_TEXT } from "@/lib/server/db";

export function Notice({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex gap-2 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function DatabaseNotice({ reason }: { readonly reason: keyof typeof OUTCOME_TEXT }) {
  return (
    <Card className="p-6">
      <Notice>{OUTCOME_TEXT[reason]}</Notice>
    </Card>
  );
}

export function ReadOnlyNotice({
  role,
  signedIn,
}: {
  readonly role: string;
  readonly signedIn: boolean;
}) {
  return (
    <Notice>
      {signedIn ? (
        <>
          Your account does not have the {role} role, so this workspace is read only.{" "}
          <Link href="/account" className="font-medium underline underline-offset-2">
            See your account
          </Link>
          .
        </>
      ) : (
        <>
          You are not signed in, so this workspace is read only. Every figure below comes from the
          database.{" "}
          <Link href="/sign-in" className="font-medium underline underline-offset-2">
            Sign in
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
