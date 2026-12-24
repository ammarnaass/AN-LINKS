import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolveEffectiveEntitlement } from "@/shared/lib/effective-entitlement.helper";
import {
  clearCachedDashboardPlan,
  getCachedDashboardPlan,
  setCachedDashboardPlan,
  DEFAULT_PLAN,
} from "@/features/dashboard/hooks/dashboard-plan.helper";
import { isUnlimitedQuota } from "@/shared/types/subscription.types";

describe("Unified Effective Entitlement Resolver & Cache Hygiene", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCachedDashboardPlan("user_1");
  });

  it("selects active AdminSubscriptionGrant over lower-tier UserSubscription without erasing gateway state", async () => {
    const now = new Date();
    const future = new Date(now.getTime() + 7 * 86_400_000);
    const mockDb = {
      userSubscription: {
        findUnique: vi.fn().mockResolvedValue({
          status: "ACTIVE",
          billingCycle: "MONTHLY",
          currency: "USD",
          amountPaid: 14,
          currentPeriodEnd: future,
          cancelAtPeriodEnd: false,
          gatewayCode: "stripe",
          gatewaySubscriptionId: "sub_stripe_123",
          plan: { id: "p_pro", slug: "pro", nameAr: "المحترفين", nameEn: "Pro", badgeAr: null, sortOrder: 2, quotas: { maxLinks: 100, maxSocials: 15, storeCommissionRate: 0 } },
        }),
      },
      adminSubscriptionGrant: {
        findFirst: vi.fn().mockResolvedValue({
          id: "grant_1",
          status: "ACTIVE",
          billingCycle: "CUSTOM",
          expiresAt: future,
          reason: "VIP partner trial",
          plan: { id: "p_biz", slug: "business", nameAr: "الأعمال", nameEn: "Business", badgeAr: null, sortOrder: 3, quotas: { maxLinks: 9999, maxSocials: 9999, allowOutgoingWebhooks: true, storeCommissionRate: 0 } },
        }),
      },
      subscriptionPlan: {
        findFirst: vi.fn().mockResolvedValue({ id: "p_free", slug: "free", nameAr: "المجانية", nameEn: "Free", quotas: { maxLinks: 15, maxSocials: 4, storeCommissionRate: 5 } }),
      },
    } as any;

    const result = await resolveEffectiveEntitlement(mockDb, "user_1", now);
    expect(result.isSubscribed).toBe(true);
    expect(result.effectiveSource).toBe("ADMIN_GRANT");
    expect(result.plan.slug).toBe("business");
    expect(result.quotas.maxLinks).toBe(9999);
    expect(result.quotas.maxSocials).toBe(9999);
    expect(result.quotas.allowOutgoingWebhooks).toBe(true);
    expect(result.gatewaySubscriptionId).toBe("sub_stripe_123");
  });

  it("never treats slug === 'free' as a paid subscription even when UserSubscription is ACTIVE", async () => {
    const now = new Date();
    const future = new Date(now.getTime() + 30 * 86_400_000);
    const mockDb = {
      userSubscription: {
        findUnique: vi.fn().mockResolvedValue({
          status: "ACTIVE",
          billingCycle: "MONTHLY",
          currency: "USD",
          amountPaid: 0,
          currentPeriodEnd: future,
          cancelAtPeriodEnd: false,
          gatewayCode: "free",
          gatewaySubscriptionId: null,
          plan: { id: "p_free", slug: "free", nameAr: "المجانية", nameEn: "Free", badgeAr: null, sortOrder: 1, quotas: { maxLinks: 15, maxSocials: 4, storeCommissionRate: 5 } },
        }),
      },
      adminSubscriptionGrant: { findFirst: vi.fn().mockResolvedValue(null) },
      subscriptionPlan: { findFirst: vi.fn().mockResolvedValue({ id: "p_free", slug: "free", nameAr: "المجانية", nameEn: "Free", quotas: { maxLinks: 15, maxSocials: 4, storeCommissionRate: 5 } }) },
    } as any;

    const result = await resolveEffectiveEntitlement(mockDb, "user_free", now);
    expect(result.isSubscribed).toBe(false);
    expect(result.effectiveSource).toBe("FREE");
    expect(result.plan.slug).toBe("free");
  });

  it("recognizes both <= 0 and >= 9999 uniformly as unlimited quotas", () => {
    expect(isUnlimitedQuota(9999)).toBe(true);
    expect(isUnlimitedQuota(0)).toBe(true);
    expect(isUnlimitedQuota(15)).toBe(false);
    expect(isUnlimitedQuota(100)).toBe(false);
  });

  it("clears both in-memory and localStorage cache in clearCachedDashboardPlan", () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", { value: globalThis, configurable: true });
    Object.defineProperty(globalThis, "localStorage", {
      value: {
        get length() { return store.size; },
        key: (idx: number) => Array.from(store.keys())[idx] ?? null,
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v); },
        removeItem: (k: string) => { store.delete(k); },
      },
      configurable: true,
    });

    setCachedDashboardPlan({ ...DEFAULT_PLAN, planSlug: "pro", isSubscribed: true }, "u_test");
    expect(getCachedDashboardPlan("u_test").planSlug).toBe("pro");
    expect(store.size).toBe(1);

    clearCachedDashboardPlan("u_test");
    expect(store.size).toBe(0);
    expect(getCachedDashboardPlan("u_test").planSlug).toBe("free");
  });
});
