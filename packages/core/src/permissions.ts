import { DomainError } from "./errors.js";

export const ROLES = ["landowner", "auditor", "registry", "regulator", "buyer", "admin"] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | "project.register"
  | "consent.record"
  | "unit.propose"
  | "field.measure"
  | "site.recalibrate"
  | "unit.verify"
  | "unit.reject"
  | "unit.issue"
  | "unit.authorize"
  | "unit.retire"
  | "unit.buy"
  | "sale.confirm"
  | "reading.verify"
  | "alert.acknowledge"
  | "device.manage"
  | "method.load"
  | "user.manage"
  | "data.purge"
  | "export.audit"
  | "export.registry"
  | "audit.read"
  | "origin.read";

/**
 * What each role may do. Duties are split so no single role can take a unit from proposal to
 * issue: the landowner proposes, the auditor verifies, the registry issues, the regulator
 * authorizes transfers. The administrator runs the system but has no say over units.
 */
export const GRANTS: Readonly<Record<Role, readonly Permission[]>> = {
  landowner: ["project.register", "consent.record", "unit.propose", "sale.confirm"],
  auditor: [
    "field.measure",
    "site.recalibrate",
    "unit.verify",
    "unit.reject",
    "reading.verify",
    "alert.acknowledge",
    "export.audit",
    "audit.read",
    "origin.read",
  ],
  registry: [
    "unit.issue",
    "unit.reject",
    "unit.retire",
    "export.audit",
    "export.registry",
    "audit.read",
  ],
  regulator: ["unit.authorize", "export.audit", "export.registry", "audit.read"],
  buyer: ["unit.retire", "unit.buy"],
  admin: [
    "device.manage",
    "method.load",
    "user.manage",
    "data.purge",
    "alert.acknowledge",
    "audit.read",
    "origin.read",
  ],
};

export const isRole = (value: string): value is Role =>
  (ROLES as readonly string[]).includes(value);

export function can(roles: readonly Role[], permission: Permission): boolean {
  return roles.some((role) => GRANTS[role].includes(permission));
}

export function requirePermission(roles: readonly Role[], permission: Permission): void {
  if (!can(roles, permission)) {
    throw new DomainError("FORBIDDEN", `This account may not ${permission.replace(".", " ")}.`);
  }
}
