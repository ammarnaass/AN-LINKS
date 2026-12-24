import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/shared/db";
import { getActiveSubscription, getCreatorQuotaEntitlements } from "@/shared/lib/active-subscription-quota.server";
import {
  grantAdminSubscription,
  updateAdminUserSubscription,
} from "@/features/admin/server/admin-user-subscription.service";

describe("Subscription Plans (Free, Pro, Business) & Admin Grant Integration", () => {
  const ts = Date.now();
  let testUserId = "";
  let testAdminId = "";

  beforeAll(async () => {
    const [u, a] = await Promise.all([
      prisma.user.create({
        data: { email: `sub_user_${ts}@anlinks.dev`, username: `sub_user_${ts}`, role: "USER" },
      }),
      prisma.user.create({
        data: { email: `sub_admin_${ts}@anlinks.dev`, username: `sub_admin_${ts}`, role: "ADMIN" },
      }),
    ]);
    testUserId = u.id;
    testAdminId = a.id;
  });

  afterAll(async () => {
    await prisma.financialAuditLog.deleteMany({ where: { adminId: testAdminId } });
    await prisma.adminSubscriptionGrant.deleteMany({ where: { userId: testUserId } });
    await prisma.userSubscription.deleteMany({ where: { userId: testUserId } });
    await prisma.user.deleteMany({ where: { id: { in: [testUserId, testAdminId].filter(Boolean) } } });
  });

  it("1. verifies PostgreSQL has canonical Free, Pro, and Business active plans without test-custom-domain-pro", async () => {
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, isPopular: true },
    });
    expect(plans.map((p) => p.slug)).toEqual(["free", "pro", "business"]);
    expect(plans.find((p) => p.slug === "pro")?.isPopular).toBe(true);
    const leaked = await prisma.subscriptionPlan.findUnique({ where: { slug: "test-custom-domain-pro" } });
    expect(leaked).toBeNull();
  });

  it("2. grants Business plan via ADMIN_GRANT without minting invoices and propagates quotas immediately", async () => {
    const granted = await grantAdminSubscription(
      testUserId,
      { action: "GRANT", planSlug: "business", billingCycle: "CUSTOM", durationDays: 14, reason: "Integration verify" },
      testAdminId
    );
    expect(granted.planSlug).toBe("business");
    expect(granted.effectiveSource).toBe("ADMIN_GRANT");

    const [active, entitlements, invoiceCount, userAfterGrant] = await Promise.all([
      getActiveSubscription(testUserId),
      getCreatorQuotaEntitlements(testUserId),
      prisma.financialInvoice.count({ where: { userId: testUserId } }),
      prisma.user.findUnique({ where: { id: testUserId }, select: { role: true } }),
    ]);

    expect(active.isSubscribed).toBe(true);
    expect(active.plan.slug).toBe("business");
    expect(entitlements.allowOutgoingWebhooks).toBe(true);
    expect(entitlements.maxLinks).toBe(9999);
    expect(invoiceCount).toBe(0);
    expect(userAfterGrant?.role).toBe("PRO");

    const revoked = await updateAdminUserSubscription(
      testUserId,
      { action: "REVOKE_GRANT", reason: "Cleanup verify" },
      testAdminId
    );
    expect(revoked.planSlug).toBe("free");
    expect(revoked.effectiveSource).toBe("FREE");

    const userAfterRevoke = await prisma.user.findUnique({ where: { id: testUserId }, select: { role: true } });
    expect(userAfterRevoke?.role).toBe("USER");
  });
});
