import { ROLE_KEYS, type RoleKey } from "./site-roles";

/** Which workspace opens first for someone who holds several roles. */
const ORDER: readonly RoleKey[] = [
  "admin",
  "regulator",
  "registry",
  "auditor",
  "landowner",
  "buyer",
];

/** The roles a person holds, as workspace keys, in the order the menu lists them. */
export function ownRoles(roles: readonly string[]): RoleKey[] {
  return ORDER.filter((r) => ROLE_KEYS.includes(r) && roles.includes(r));
}

/**
 * Where a signed-in person lands when they did not ask for a particular page. People with no
 * role yet, or who must set a new password first, go to the account page.
 */
export function landingFor(roles: readonly string[], mustChangePassword = false): string {
  const first = ownRoles(roles)[0];
  return first === undefined || mustChangePassword ? "/account" : `/dashboard/${first}`;
}
