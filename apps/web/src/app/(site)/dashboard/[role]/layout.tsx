import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { LanguageSwitch } from "@/components/site/language-switch";
import { DashboardSidebar } from "@/components/site/dashboard-sidebar";
import { DashboardTopbar } from "@/components/site/dashboard-topbar";
import { requestLocale } from "@/lib/server/locale";
import { testRolesEnabled } from "@/lib/server/identity";
import { accountPhoto, sessionAccount } from "@/lib/server/session";
import { ownRoles } from "@/lib/home";
import { ROLE_KEYS, isRole } from "@/lib/site-roles";

interface Props {
  readonly children: ReactNode;
  readonly params: Promise<{ role: string }>;
}

export default async function DashboardLayout({ children, params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  const account = await sessionAccount();
  const photo = await accountPhoto();
  const locale = await requestLocale();
  if (account?.mustChangePassword === true) redirect("/account");
  const mode =
    account?.roles.includes(role) === true
      ? "signed-in"
      : testRolesEnabled()
        ? "test"
        : "read-only";

  // Test identities (a sandbox switch) may open every workspace; real people see only their own.
  const roles = mode === "test" ? ROLE_KEYS : account === null ? [role] : ownRoles(account.roles);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh min-w-0 self-start overflow-x-hidden overflow-y-auto lg:block">
        <DashboardSidebar role={role} locale={locale} />
      </aside>
      <div className="flex min-h-dvh min-w-0 flex-col">
        <DashboardTopbar
          role={role}
          mode={mode}
          roles={roles}
          name={account?.name ?? null}
          photo={photo}
          locale={locale}
          languageSwitch={<LanguageSwitch locale={locale} back={`/dashboard/${role}`} />}
        />
        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 flex-1 bg-muted/30 p-4 outline-none sm:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
