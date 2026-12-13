import { describe, expect, it } from "vitest";
import { landownerText, plainError, stateName } from "./landowner";
import { navName, roleName } from "./shell";

describe("plainError", () => {
  it("turns a known message into plain Bangla", () => {
    expect(plainError("bn", "INVALID_INPUT", "Give the project a name.")).toBe(
      "প্রকল্পের একটি নাম দিন।",
    );
    expect(
      plainError("bn", "PLOT_ALREADY_CREDITED", "Plot WT1P1SP1 is already in a project."),
    ).toContain("WT1P1SP1");
  });

  it("falls back to a line for the error code, then to the English text", () => {
    expect(
      plainError("bn", "MISSING_CONSENT", "A consent record is required to issue a unit."),
    ).toContain("সম্মতি");
    expect(plainError("bn", "INVALID_INPUT", "Something new.")).toContain("Something new.");
  });

  it("keeps English as it is, with a plainer line for the vague one", () => {
    expect(plainError("en", "INVALID_INPUT", "Give the project a name.")).toBe(
      "Give the project a name.",
    );
    expect(plainError("en", "FORBIDDEN", "No role grants this.")).toBe(
      "Your account is not allowed to do this.",
    );
  });
});

describe("words", () => {
  it("has the same keys in both languages", () => {
    expect(Object.keys(landownerText("bn")).sort()).toEqual(
      Object.keys(landownerText("en")).sort(),
    );
  });

  it("names every unit state in both languages", () => {
    for (const s of [
      "proposed",
      "validated",
      "verified",
      "issued",
      "authorized",
      "retired",
      "rejected",
    ] as const) {
      expect(stateName("bn", s)).not.toBe(stateName("en", s));
    }
  });

  it("falls back to the English name for an unknown menu item", () => {
    expect(navName("bn", "Map")).toBe("মানচিত্র");
    expect(navName("bn", "Something else")).toBe("Something else");
    expect(roleName("en", "admin", "Administrator")).toBe("Administrator");
  });
});
