import { describe, expect, it } from "vitest";
import { canonicalize } from "./canonical.js";
import { DomainError } from "./errors.js";

describe("canonicalize", () => {
  it("sorts keys at every depth and drops whitespace", () => {
    expect(canonicalize({ b: 1, a: { d: [2, { z: 1, y: 2 }], c: null } })).toBe(
      '{"a":{"c":null,"d":[2,{"y":2,"z":1}]},"b":1}',
    );
  });

  it("gives the same text for equal values with different key order", () => {
    expect(canonicalize({ x: 1, y: 2 })).toBe(canonicalize({ y: 2, x: 1 }));
  });

  it("writes negative zero as zero", () => {
    expect(canonicalize(-0)).toBe("0");
  });

  it("refuses numbers that are not finite", () => {
    expect(() => canonicalize(Number.NaN)).toThrow(DomainError);
    expect(() => canonicalize({ v: Number.POSITIVE_INFINITY })).toThrow(DomainError);
  });
});
