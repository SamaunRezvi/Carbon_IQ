import { accessRequestOf, emailVerified, hasPassword } from "@carbon-iq/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { UserAvatar } from "@/components/site/user-avatar";
import { LanguageSwitch } from "@/components/site/language-switch";
import { ActionForm } from "@/components/workspace/action-form";
import { TextField } from "@/components/workspace/fields";
import { ROLE_NAME, accountText } from "@/lib/messages/account";
import { passwordText } from "@/lib/messages/password";
import { database } from "@/lib/server/db";
import { requestLocale } from "@/lib/server/locale";
import { mailConfigured } from "@/lib/server/mail";
import { accountPhoto, sessionAccount } from "@/lib/server/session";
import { changePasswordAction, resendVerifyAction } from "../sign-in/actions";
import { requestAccessAction, signOutAction, updateProfileAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account" };

export default async function Account() {
  const account = await sessionAccount();
  if (account === null) redirect("/sign-in?next=/account");
  const locale = await requestLocale();
  const photo = await accountPhoto();
  const t = accountText(locale);
  const p = passwordText(locale);
  const db = database();
  const request = db === null ? null : await accessRequestOf(db, account.id);
  const [withPassword, confirmed] =
    db === null
      ? [false, false]
      : await Promise.all([hasPassword(db, account.id), emailVerified(db, account.id)]);
  const waiting = request !== null && request.decision === null;
  // Staff roles are made by an administrator, so those accounts never see the form.
  const staff = account.roles.some((r) => r !== "landowner" && r !== "buyer");
  const canAsk =
    !waiting && !staff && !(account.roles.includes("landowner") && account.roles.includes("buyer"));

  return (
    <div lang={locale} className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-16">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t.accountTitle}</h1>
          <p className="mt-2 text-muted-foreground">
            {t.signedInAs}: <span className="font-medium text-foreground">{account.name}</span>{" "}
            <span className="break-all">({account.email})</span>
          </p>
        </div>
        <LanguageSwitch locale={locale} back="/account" />
      </div>

      {account.mustChangePassword === true && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          {p.mustChange}
        </div>
      )}

      <Card className="gap-4 p-6">
        <h2 className="text-lg font-semibold">{t.profileTitle}</h2>
        <p className="text-sm text-muted-foreground">{t.profileLead}</p>
        <div className="flex items-center gap-4">
          <UserAvatar name={account.name} photo={photo} className="h-16 w-16 text-lg" />
          <p className="text-sm text-muted-foreground">{t.photoHint}</p>
        </div>
        <ActionForm action={updateProfileAction} submit={t.profileSave} working={t.profileSaving}>
          <TextField name="name" label={t.nameLabel} defaultValue={account.name} required />
          <div className="space-y-1.5">
            <Label htmlFor="f-photo">{t.photoLabel}</Label>
            <Input id="f-photo" name="photo" type="file" accept="image/png,image/jpeg,image/webp" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="remove" className="h-4 w-4" />
            {t.photoRemove}
          </label>
        </ActionForm>
      </Card>

      <Card className="gap-4 p-6">
        <h2 className="text-lg font-semibold">{p.accountPassword}</h2>
        <p className="text-sm text-muted-foreground">
          {withPassword ? p.accountPasswordSet : p.accountPasswordNone}
        </p>
        <ActionForm
          action={changePasswordAction}
          submit={withPassword ? p.changeButton : p.addButton}
          working={p.saving}
        >
          {withPassword && (
            <TextField
              name="current"
              label={p.currentLabel}
              type="password"
              autoComplete="current-password"
            />
          )}
          <TextField
            name="password"
            label={p.newLabel}
            type="password"
            autoComplete="new-password"
            hint={p.passwordHint}
          />
          <TextField
            name="confirm"
            label={p.confirmLabel}
            type="password"
            autoComplete="new-password"
          />
        </ActionForm>
        <div className="space-y-2 border-t pt-4 text-sm">
          <p className={confirmed ? "text-emerald-700" : "text-muted-foreground"}>
            {confirmed ? p.emailOk : p.emailNot}
          </p>
          {!confirmed && mailConfigured() && (
            <ActionForm
              action={resendVerifyAction}
              submit={p.resend}
              working={p.sending}
              variant="outline"
            />
          )}
        </div>
      </Card>

      <Card className="gap-4 p-6">
        <h2 className="text-lg font-semibold">{t.yourRole}</h2>
        {account.roles.length === 0 ? (
          <p className="text-muted-foreground">{t.noRole}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {account.roles.map((r) => (
              <Button key={r} asChild>
                <Link href={`/dashboard/${r}`}>
                  {t.open}: {ROLE_NAME[locale][r]}
                </Link>
              </Button>
            ))}
          </div>
        )}
      </Card>

      {waiting && (
        <Card className="gap-3 p-6" role="status">
          <div className="flex gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-medium">{t.waiting}</p>
              <p className="text-sm text-muted-foreground">
                {t.askedFor}: {ROLE_NAME[locale][request.role]}
              </p>
            </div>
          </div>
        </Card>
      )}

      {request?.decision === "rejected" && (
        <Card className="gap-2 p-6">
          <p className="font-medium">{t.refused}</p>
          <p className="text-muted-foreground">{request.reason}</p>
          <p className="text-sm text-muted-foreground">{t.askAgain}</p>
        </Card>
      )}

      {canAsk && (
        <Card className="gap-4 p-6">
          <div>
            <h2 className="text-lg font-semibold">{t.askTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.askLead}</p>
          </div>
          <ActionForm action={requestAccessAction} submit={t.send} working={t.sending}>
            <fieldset className="space-y-3">
              <legend className="sr-only">{t.askTitle}</legend>
              {(
                [
                  ["landowner", t.askLandowner, t.askLandownerHint],
                  ["buyer", t.askBuyer, t.askBuyerHint],
                ] as const
              )
                .filter(([value]) => !account.roles.includes(value))
                .map(([value, label, hint]) => (
                  <label
                    key={value}
                    className="flex cursor-pointer gap-3 rounded-lg border p-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                  >
                    <input type="radio" name="role" value={value} required className="mt-1" />
                    <span>
                      <span className="block font-medium">{label}</span>
                      <span className="block text-sm text-muted-foreground">{hint}</span>
                    </span>
                  </label>
                ))}
            </fieldset>
            <div className="space-y-1.5">
              <label htmlFor="note" className="text-sm font-medium">
                {t.noteLabel}
              </label>
              <textarea
                id="note"
                name="note"
                rows={3}
                maxLength={1000}
                aria-describedby="note-hint"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              />
              <p id="note-hint" className="text-xs text-muted-foreground">
                {t.noteHint}
              </p>
            </div>
          </ActionForm>
        </Card>
      )}

      <form action={signOutAction}>
        <Button type="submit" variant="outline">
          <LogOut aria-hidden="true" />
          {t.signOut}
        </Button>
      </form>
    </div>
  );
}
