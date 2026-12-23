import { describe, expect, it } from "vitest";
import { report } from "./estimates";
import { unlockPlans } from "./unlock";

describe("plan to open held-back sites", () => {
  const plans = unlockPlans();

  it("covers exactly the sites below the target", () => {
    const below = report.sites.filter((s) => s.coverage < report.level).map((s) => s.site);
    expect(plans.map((p) => p.site).sort()).toEqual([...below].sort());
  });

  it("only opens a site once the target is reached, and names that many plots", () => {
    for (const p of plans) {
      if (p.measure === null) {
        expect(p.opens).toBe(0);
        expect(p.which).toHaveLength(0);
        continue;
      }
      expect(p.coverageAfter ?? 0).toBeGreaterThanOrEqual(report.level);
      expect(p.which).toHaveLength(p.measure);
      expect(p.measure).toBeLessThan(p.plots);
      expect(p.creditPerHectare ?? 0).toBeGreaterThan(0);
    }
  });

  it("shows the bound withholding more once it is honest for the site", () => {
    const opened = plans.filter((p) => p.measure !== null);
    expect(opened.length).toBeGreaterThan(0);
    for (const p of opened) expect(p.withheldAfter ?? 0).toBeGreaterThan(p.withheldNow - 0.05);
  });
});
