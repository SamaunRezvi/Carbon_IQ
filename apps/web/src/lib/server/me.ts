import { cache } from "react";
import { ownRoles, landingFor } from "@/lib/home";
import { roleName, shellText } from "@/lib/messages/shell";
import { bellWords } from "@/lib/messages/notify";
import type { Locale } from "@/lib/i18n";
import { ROLES, type RoleKey } from "@/lib/site-roles";
import { noticesFor, type NoticesView } from "./notices";
import { accountPhoto, sessionAccount } from "./session";

export interface Me {
  readonly name: string;
  readonly photo: string | null;
  readonly roles: readonly RoleKey[];
  readonly landing: string;
  readonly notices: NoticesView;
}

/** Everything the page frame needs about the signed-in person, read once per request. */
export const currentMe = cache(async (locale: Locale): Promise<Me | null> => {
  const account = await sessionAccount();
  if (account === null) return null;
  const [photo, notices] = await Promise.all([accountPhoto(), noticesFor(account, locale)]);
  return {
    name: account.name,
    photo,
    roles: ownRoles(account.roles),
    landing: landingFor(account.roles, account.mustChangePassword === true),
    notices,
  };
});

export const menuWords = (locale: Locale) => {
  const t = shellText(locale);
  return {
    dashboard: t.dashboard,
    updateProfile: t.updateProfile,
    account: t.myAccount,
    home: t.home,
    switchRole: t.switchRole,
    signOut: t.signOut,
  };
};

export const roleLabel = (locale: Locale, key: RoleKey): string =>
  roleName(locale, key, ROLES[key].label);

export { bellWords };
