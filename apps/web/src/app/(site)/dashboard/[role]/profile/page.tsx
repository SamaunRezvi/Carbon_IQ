import { requireWorkspace } from "@/lib/server/identity";
import { notFound, redirect } from "next/navigation";
import { ProfileForm } from "@/components/workspace/profile-form";
import { Card } from "@/components/ui/card";
import { ownRoles } from "@/lib/home";
import { ROLE_NAME, accountText } from "@/lib/messages/account";
import { requestLocale } from "@/lib/server/locale";
import { accountPhoto, sessionAccount } from "@/lib/server/session";
import { isRole } from "@/lib/site-roles";
import { updateProfileAction } from "../../../(public)/account/actions";

export const dynamic = "force-dynamic";

export default async function Profile({ params }: { readonly params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const account = await sessionAccount();
  if (account === null) redirect(`/sign-in?next=/dashboard/${role}/profile`);
  const locale = await requestLocale();
  const t = accountText(locale);
  const photo = await accountPhoto();
  const roles = ownRoles(account.roles)
    .map((r) => ROLE_NAME[locale][r])
    .join(", ");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t.profilePageTitle}</h1>
        <p className="mt-1 text-muted-foreground">{t.profilePageLead}</p>
      </div>
      <Card className="p-6">
        <ProfileForm
          action={updateProfileAction}
          name={account.name}
          email={account.email}
          roles={roles === "" ? t.noRoleShort : roles}
          photo={photo}
          words={{
            photoTitle: t.photoTitle,
            choose: t.photoChoose,
            remove: t.photoRemove,
            hint: t.photoHint,
            email: t.emailLabel,
            role: t.roleLabel,
            name: t.nameLabel,
            save: t.profileSave,
            saving: t.profileSaving,
          }}
        />
      </Card>
    </div>
  );
}
