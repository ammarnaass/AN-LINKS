import { describe, it, expect } from "vitest";
import { PRICING_PLANS, COMPARISON_FEATURES, calculatePrice } from "@/features/landing";

describe("Pricing Page Data & Logic", () => {
  it("should have 4 core tiers including creator matching seeded plans", () => {
    expect(PRICING_PLANS).toHaveLength(4);
    expect(PRICING_PLANS.map((p) => p.id)).toEqual(["free", "creator", "pro", "agency"]);
    expect(PRICING_PLANS[0].name).toBe("البداية المجانية");
    expect(PRICING_PLANS[1].name).toBe("باقة صناع المحتوى");
    expect(PRICING_PLANS[2].name).toBe("صانع المحتوى المحترف");
    expect(PRICING_PLANS[3].name).toBe("الأعمال والوكالات");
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

