import { describe, expect, it } from "vitest";
import { shade, shadeRgb } from "./soil-shade";

describe("soil shade", () => {
  const range = [0.5, 2] as const;

  it("runs from light sand at the lowest density to dark brown at the highest", () => {
    expect(shadeRgb(0.5, range)).toEqual([222, 200, 160]);
    expect(shadeRgb(2, range)).toEqual([92, 62, 38]);
    expect(shade(2, range)).toBe("rgb(92 62 38)");
  });

  it("keeps values outside the range at the ends", () => {
    expect(shadeRgb(0.1, range)).toEqual(shadeRgb(0.5, range));
    expect(shadeRgb(3, range)).toEqual(shadeRgb(2, range));
  });
});
