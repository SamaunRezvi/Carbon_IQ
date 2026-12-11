import { describe, expect, it } from "vitest";
import { DomainError } from "./errors.js";
import { GRANTS, ROLES, can, requirePermission } from "./permissions.js";

describe("permissions", () => {
  it("splits duties so no role can both verify and issue", () => {
    for (const role of ROLES) {
      expect(can([role], "unit.verify") && can([role], "unit.issue")).toBe(false);
    }
  });

  it("gives the administrator no power over units", () => {
    expect(GRANTS.admin.some((p) => p.startsWith("unit."))).toBe(false);
  });

  it("refuses with a domain error", () => {
    expect(() => {
      requirePermission(["buyer"], "unit.issue");
    }).toThrow(DomainError);
    expect(can(["landowner", "buyer"], "unit.retire")).toBe(true);
  });
});
