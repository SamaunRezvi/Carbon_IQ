import { describe, expect, it } from "vitest";
import { accountText } from "./messages/account";
import { pickLocale } from "./i18n";

describe("language choice", () => {
  it("uses a saved choice first, then the browser's first language", () => {
    expect(pickLocale("bn", "en-US,en;q=0.9")).toBe("bn");
    expect(pickLocale("en", "bn-BD,bn;q=0.9")).toBe("en");
    expect(pickLocale(undefined, "bn-BD,bn;q=0.9,en;q=0.8")).toBe("bn");
    expect(pickLocale(undefined, "en-US,bn;q=0.5")).toBe("en");
    expect(pickLocale("fr", null)).toBe("en");
  });

  it("has every sign-in and account message in both languages", () => {
    const en = accountText("en");
    const bn = accountText("bn");
    expect(Object.keys(bn).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(bn.errors).sort()).toEqual(Object.keys(en.errors).sort());
    for (const [key, value] of Object.entries(bn)) {
      if (typeof value === "string") expect(value.trim(), key).not.toBe("");
    }
    // Bangla text must contain Bangla letters, so an English line is never left in by mistake,
    // except the product name Google, which is not translated.
    for (const [key, value] of Object.entries(bn)) {
      if (typeof value === "string" && !["google"].includes(key))
        expect(/[ঀ-৿]/.test(value), key).toBe(true);
    }
  });
});
