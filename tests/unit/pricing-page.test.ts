import { describe, it, expect } from "vitest";
import { PRICING_PLANS, COMPARISON_FEATURES, calculatePrice } from "@/features/landing";

describe("Pricing Page Data & Logic", () => {
  it("should have 3 official core tiers (free, pro, business)", () => {
    expect(PRICING_PLANS).toHaveLength(3);
    expect(PRICING_PLANS.map((p) => p.id)).toEqual(["free", "pro", "business"]);
    expect(PRICING_PLANS[0].name).toBe("الباقة المجانية");
    expect(PRICING_PLANS[1].name).toBe("باقة المحترفين");
    expect(PRICING_PLANS[2].name).toBe("باقة الأعمال");
  });

  it("should calculate 2-month (~17%) discount on yearly billing cycle", () => {
    const pro = PRICING_PLANS.find((p) => p.id === "pro")!;
    const monthly = calculatePrice(pro, false);
    const yearlyMonthlyEquiv = calculatePrice(pro, true);
    expect(yearlyMonthlyEquiv).toBeLessThan(monthly);
    expect(yearlyMonthlyEquiv).toBe(12); // $14/mo -> $12/mo on yearly
  });

  it("should provide full feature comparison matrix", () => {
    expect(COMPARISON_FEATURES.length).toBeGreaterThan(8);
  });
});
