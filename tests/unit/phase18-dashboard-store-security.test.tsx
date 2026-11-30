import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { moveLinkById } from "@/features/links/validators/link.validator";
import { validateOwnedProductReferences } from "@/features/products/server/product-marketing.helper";
import { LinkAppearanceCustomizer } from "@/features/links/components/LinkAppearanceCustomizer";
import {
  setCachedDashboardPlan,
  getCachedDashboardPlan,
  clearCachedDashboardPlan,
} from "@/features/dashboard/hooks/useDashboardPlan";
import { StoreAndOrdersStudio } from "@/features/orders/components/StoreAndOrdersStudio";
import { TopLinksTable } from "@/features/analytics/components/TopLinksTable";
import { useCurrentUser, setAuthCache, clearAuthCache } from "@/features/auth/hooks/useCurrentUser";
import { summarizePaidRevenueByCurrency } from "@/features/orders/server/revenue-aggregation.helper";
import { sanitizeSafeNavigationUrl } from "@/shared/utils/url-sanitizer";
import { AddLinkForm } from "@/features/links/components/AddLinkForm";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard/orders",
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  signOut: vi.fn(),
}));

describe("Phase 18: Dashboard Security, Store Studio & DnD Verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCachedDashboardPlan();
    clearAuthCache();
  });

  it("moves dragged link accurately by ID inside the full links list without corrupting hidden drafts", () => {
    const allLinks = [
      { id: "a", title: "Active 1", position: 0 },
      { id: "d", title: "Draft Hidden", position: 1 },
      { id: "b", title: "Active 2", position: 2 },
    ];
    const reordered = moveLinkById(allLinks, "b", "a");
    expect(reordered.map((l) => l.id)).toEqual(["b", "a", "d"]);
    expect(reordered.map((l) => l.position)).toEqual([0, 1, 2]);
  });

  it("rejects cross-tenant bundleProductIds or orderBumpProductId references", async () => {
    const mockDb = {
      digitalProduct: {
        findMany: vi.fn().mockResolvedValue([{ id: "owned-1" }]),
      },
    };
    const badResult = await validateOwnedProductReferences(
      mockDb as any,
      "creator-a",
      ["owned-1", "foreign-product-99"],
      "bump-foreign"
    );
    expect(badResult.valid).toBe(false);

    mockDb.digitalProduct.findMany.mockResolvedValueOnce([{ id: "owned-1" }, { id: "owned-2" }]);
    const okResult = await validateOwnedProductReferences(
      mockDb as any,
      "creator-a",
      ["owned-1"],
      "owned-2"
    );
    expect(okResult.valid).toBe(true);
  });

  it("renders customTextColor picker inside LinkAppearanceCustomizer", () => {
    const html = renderToStaticMarkup(
      <LinkAppearanceCustomizer
        link={{
          id: "l1",
          title: "رابط اختبار",
          url: "https://example.com",
          type: "LINK",
          isActive: true,
          position: 0,
        }}
        onUpdate={vi.fn()}
      />
    );
    expect(html).toContain("لون خلفية الزر");
    expect(html).toContain("لون نص الزر");
    expect(html).toContain("لون الإطار (Border)");
  });

  it("isolates plan cache across user IDs and clears cleanly", () => {
    setCachedDashboardPlan(
      {
        planName: "VIP",
        planSlug: "vip",
        isSubscribed: true,
        billingCycle: "MONTHLY",
        currentPeriodEnd: null,
        amountPaid: 100,
        currency: "SAR",
        quotas: { linksUsed: 1, linksMax: 100, customDomain: true, removeBranding: true },
      },
      "user-alpha"
    );
    expect(getCachedDashboardPlan("user-beta").planSlug).toBe("free");
    expect(getCachedDashboardPlan("user-alpha").planSlug).toBe("vip");
    clearCachedDashboardPlan();
    expect(getCachedDashboardPlan("user-alpha").planSlug).toBe("free");
  });

  it("does not elevate admin@anlinks.dev / sysadmin on client when role is USER", () => {
    setAuthCache({
      id: "u1",
      email: "admin@anlinks.dev",
      username: "sysadmin",
      role: "USER",
    });
    let state: { isAdmin?: boolean; role?: string } | null = null;
    function Probe() {
      state = useCurrentUser();
      return null;
    }
    renderToStaticMarkup(<Probe />);
    expect((state as { isAdmin?: boolean } | null)?.isAdmin).toBe(false);
    expect((state as { role?: string } | null)?.role).toBe("USER");
  });

  it("renders unified StoreAndOrdersStudio navigation tabs and TopLinksTable clickShare without dashes", () => {
    const storeHtml = renderToStaticMarkup(<StoreAndOrdersStudio />);
    expect(storeHtml).toContain("الطلبات والمبيعات");
    expect(storeHtml).toContain("المنتجات والدورات");
    expect(storeHtml).toContain("الكوبونات والضرائب");

    const tableHtml = renderToStaticMarkup(
      <TopLinksTable
        topLinks={[
          {
            id: "1",
            rank: 1,
            title: "دورتي",
            badge: "رابط مخصص",
            badgeColor: "bg-primary/10 text-primary",
            icon: "link",
            iconColor: "bg-primary/15 text-primary",
            url: "https://example.com",
            clicks: 50,
            ctr: "12%",
            barWidth: "40%",
            barColor: "bg-primary",
            clickShare: "65%",
            tag: "الأعلى نقراً",
            tagColor: "text-primary",
          },
        ]}
      />
    );
    expect(tableHtml).toContain("الحصة من النقرات:");
    expect(tableHtml).toContain("65%");
    expect(tableHtml).not.toContain("الارتداد:");
  });

  it("keeps mixed-currency revenue segregated into primaryCurrency + currencyTotals without cross-currency summing", () => {
    const agg = summarizePaidRevenueByCurrency([
      { currency: "SAR", gross: 200, net: 190, count: 2 },
      { currency: "USD", gross: 50, net: 45, count: 1 },
    ]);
    expect(agg.primaryCurrency).toBe("SAR");
    expect(agg.primaryGrossRevenue).toBe(200);
    expect(agg.primaryNetRevenue).toBe(190);
    expect(agg.totalPaidOrdersCount).toBe(3);
    expect(agg.currencyTotals).toHaveLength(2);
  });

  it("blocks dangerous URI schemes via sanitizeSafeNavigationUrl while allowing https and relative upload paths", () => {
    expect(sanitizeSafeNavigationUrl("javascript:alert(1)").valid).toBe(false);
    expect(sanitizeSafeNavigationUrl("data:text/html,<script>").valid).toBe(false);
    expect(sanitizeSafeNavigationUrl("/uploads/thumb.png", { allowRelative: true })).toEqual({
      valid: true,
      normalizedUrl: "/uploads/thumb.png",
    });
    expect(sanitizeSafeNavigationUrl("example.com/shop").normalizedUrl).toBe("https://example.com/shop");
  });

  it("omits non-persisted category buttons from AddLinkForm", () => {
    const formHtml = renderToStaticMarkup(
      <AddLinkForm existingCount={0} onAdd={vi.fn()} onCancel={vi.fn()} />
    );
    expect(formHtml).not.toContain("نوع أو تصنيف الرابط");
  });
});
