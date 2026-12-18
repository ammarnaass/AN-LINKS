import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { SUBSCRIPTION_PLANS_SEED } from "../../prisma/data/financials-plans";
import { PRICING_PLANS, COMPARISON_FEATURES } from "@/features/landing";
import { pricingTiersAr, pricingTiersEn, pricingTiersFr } from "@/features/landing/constants/i18n";

describe("free plan quota consistency", () => {
  it("seeds free plan as 15 links / 5% commission and keeps paid plans at 0%", () => {
    const free = SUBSCRIPTION_PLANS_SEED.find((p) => p.slug === "free")!;
    expect(free.quotas.maxLinks).toBe(15);
    expect(free.quotas.storeCommissionRate).toBe(5.0);
    for (const slug of ["creator", "pro", "agency"]) {
      expect(SUBSCRIPTION_PLANS_SEED.find((p) => p.slug === slug)!.quotas.storeCommissionRate).toBe(0.0);
    }
  });

  it("excludes legacy 5-link/10% free-tier defaults from runtime and admin fallbacks", () => {
    const linkFallbackFiles = [
      "src/shared/lib/active-subscription-quota.server.ts",
      "src/features/dashboard/hooks/dashboard-plan.helper.ts",
      "src/features/settings/components/subscription/SubscriptionQuotasGrid.tsx",
      "src/features/admin/components/payments/tabs/plans/PlanPricingCard.tsx",
      "src/features/admin/components/payments/tabs/PlanQuotasSubTab.tsx",
    ];
    const commissionFallbackFiles = [
      "src/shared/lib/active-subscription-quota.server.ts",
      "src/features/dashboard/hooks/dashboard-plan.helper.ts",
      "src/features/settings/server/payout-balance.helper.ts",
      "src/features/appointments/server/services.service.ts",
      "src/features/payments/server/settlement.service.ts",
      "src/features/courses/server/recurring-renewal-tx.helper.ts",
      "src/features/admin/components/payments/tabs/plans/PlanPricingCard.tsx",
      "src/features/admin/components/payments/tabs/PlanQuotasSubTab.tsx",
    ];
    for (const file of linkFallbackFiles) {
      const src = fs.readFileSync(file, "utf8");
      expect(src, file).toContain("15");
    }
    for (const file of commissionFallbackFiles) {
      const src = fs.readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/storeCommissionRate\s*[:=]\s*10\b/);
      expect(src, file).not.toMatch(/storeCommissionRate\s*\?\?\s*10(?:\.0)?\b/);
      expect(src, file).not.toMatch(/storeCommissionRate:\s*10\b/);
    }
    const settlement = fs.readFileSync("src/features/payments/server/settlement.service.ts", "utf8");
    expect(settlement).not.toContain("return 10.0");
    const recurring = fs.readFileSync("src/features/courses/server/recurring-renewal-tx.helper.ts", "utf8");
    expect(recurring).not.toContain("storeCommissionRate: 10");
  });

  it("keeps shared pricing constants in sync", () => {
    expect(PRICING_PLANS[0].features.join(" ")).toContain("15");
    const row = COMPARISON_FEATURES.find((r) => r.feature === "عدد الروابط")!;
    expect(row.free).toContain("15");
    expect(COMPARISON_FEATURES.find((r) => r.feature.includes("بيع المنتجات"))!.free).toContain("5%");
    for (const tiers of [pricingTiersAr, pricingTiersEn, pricingTiersFr]) {
      expect(tiers[0].features.map((f) => f.text).join(" ")).toContain("15");
    }
  });
});
