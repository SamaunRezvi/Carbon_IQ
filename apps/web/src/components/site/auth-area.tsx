import { NotificationBell } from "./notification-bell";
import { AccountMenu } from "./account-menu";
import { requestLocale } from "@/lib/server/locale";
import { bellWords, currentMe, menuWords, roleLabel } from "@/lib/server/me";

/** The bell and the avatar menu for the public pages. Drawn on the server, so no sign-in flash. */
export async function AuthArea() {
  const locale = await requestLocale();
  const me = await currentMe(locale);
  if (me === null) return null;
  const first = me.roles[0];
  return (
    <>
      <NotificationBell initial={me.notices} words={bellWords(locale)} locale={locale} />
      <AccountMenu
        name={me.name}
        photo={me.photo}
        roleLabel={first === undefined ? null : roleLabel(locale, first)}
        roles={me.roles.map((key) => ({ key, label: roleLabel(locale, key) }))}
        dashboardHref={me.landing}
        profileHref={first === undefined ? "/account" : `/dashboard/${first}/profile`}
        showHome={false}
        showName={false}
        words={menuWords(locale)}
      />
    </>
  );
}
