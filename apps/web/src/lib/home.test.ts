import { describe, expect, it } from "vitest";
import { landingFor, ownRoles } from "./home";

describe("landingFor", () => {
  it("sends someone with no role to the account page", () => {
    expect(landingFor([])).toBe("/account");
  });
  it("opens the workspace of the person's own role", () => {
    expect(landingFor(["buyer"])).toBe("/dashboard/buyer");
    expect(landingFor(["landowner", "buyer"])).toBe("/dashboard/landowner");
    expect(landingFor(["auditor", "admin"])).toBe("/dashboard/admin");
  });
  it("sends a forced password change to the account page first", () => {
    expect(landingFor(["auditor"], true)).toBe("/account");
  });
});

describe("ownRoles", () => {
  it("lists only the roles held and ignores unknown ones", () => {
    expect(ownRoles(["buyer", "landowner", "nonsense"])).toEqual(["landowner", "buyer"]);
  });
});
