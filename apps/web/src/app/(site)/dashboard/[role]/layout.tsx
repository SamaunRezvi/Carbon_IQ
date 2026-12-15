import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ChatLauncher } from "@/components/assistant/ChatLauncher";
import { LanguageSwitch } from "@/components/site/language-switch";
import { DashboardSidebar } from "@/components/site/dashboard-sidebar";
import { DashboardTopbar } from "@/components/site/dashboard-topbar";
import { requestLocale } from "@/lib/server/locale";
import { testRolesEnabled, requireWorkspace } from "@/lib/server/identity";
import { sessionAccount } from "@/lib/server/session";
import { AccountMenu } from "@/components/site/account-menu";
import { NotificationBell } from "@/components/site/notification-bell";
import { bellWords, currentMe, menuWords, roleLabel } from "@/lib/server/me";
import { ownRoles } from "@/lib/home";
import { ROLE_KEYS, isRole } from "@/lib/site-roles";

interface Props {
  readonly children: ReactNode;
  readonly params: Promise<{ role: string }>;
}

export default async function DashboardLayout({ children, params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const account = await sessionAccount();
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

  const me = await currentMe(locale);
  const userArea =
    me === null ? null : (
      <>
        <NotificationBell initial={me.notices} words={bellWords(locale)} locale={locale} />
        <AccountMenu
          name={me.name}
          photo={me.photo}
          roleLabel={roleLabel(locale, role)}
          roles={roles.map((key) => ({ key, label: roleLabel(locale, key) }))}
          dashboardHref={`/dashboard/${role}`}
          profileHref={`/dashboard/${role}/profile`}
          showHome
          showName
          words={menuWords(locale)}
        />
      </>
    );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh min-w-0 self-start overflow-x-hidden overflow-y-auto lg:block">
        <DashboardSidebar role={role} locale={locale} />
      </aside>
      <div className="flex min-h-dvh min-w-0 flex-col">
        <DashboardTopbar
          role={role}
          mode={mode}
          userArea={userArea}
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
      <ChatLauncher />
    </div>
  );
}
