import { describe, it, expect, vi } from "vitest";
import {
  resolveLinkVariant,
  calculateAbTestPerformance,
  recordVariantClickTx,
} from "@/features/links/server/link-ab.service";
import { handleRecurringSubscriptionWebhook } from "@/features/courses/server/recurring-webhook.service";
import { processAutomatedPayout } from "@/features/settings/server/payout-gateway.service";

describe("Phase 14: Link A/B Testing Engine", () => {
  it("resolves to variant A when abTestEnabled is false", () => {
    const link = {
      id: "link-1",
      title: "Main Landing",
      url: "https://example.com/main",
      abTestEnabled: false,
      abVariantTitle: "Variant Landing",
      abVariantUrl: "https://example.com/variant",
    };

    const result = resolveLinkVariant(link, 0.9);
    expect(result.variant).toBe("A");
    expect(result.url).toBe("https://example.com/main");
    expect(result.title).toBe("Main Landing");
  });

  it("splits traffic evenly between A and B when abTestEnabled is true", () => {
    const link = {
      id: "link-1",
      title: "Main Offer",
      url: "https://example.com/a",
      abTestEnabled: true,
      abVariantTitle: "Alt Offer",
      abVariantUrl: "https://example.com/b",
    };

    const variantA = resolveLinkVariant(link, 0.2);
    expect(variantA.variant).toBe("A");
    expect(variantA.url).toBe("https://example.com/a");

    const variantB = resolveLinkVariant(link, 0.7);
    expect(variantB.variant).toBe("B");
    expect(variantB.url).toBe("https://example.com/b");
    expect(variantB.title).toBe("Alt Offer");
  });

  it("calculates A/B performance metrics and winner correctly", () => {
    const stats1 = calculateAbTestPerformance(100, 150);
    expect(stats1.totalClicks).toBe(250);
    expect(stats1.splitA.percentage).toBe(40);
    expect(stats1.splitB.percentage).toBe(60);
    expect(stats1.winningVariant).toBe("B");
    expect(stats1.conversionLiftPercent).toBe(50); // (150-100)/100 = 50%

    const stats2 = calculateAbTestPerformance(0, 0);
    expect(stats2.totalClicks).toBe(0);
    expect(stats2.winningVariant).toBeNull();
  });

  it("increments the correct variant counter via recordVariantClickTx", async () => {
    const mockPrisma = {
      link: {
        update: vi.fn().mockResolvedValue({ id: "link-1" }),
      },
    };

    await recordVariantClickTx(mockPrisma as any, "link-1", "B");
    expect(mockPrisma.link.update).toHaveBeenCalledWith({
      where: { id: "link-1" },
      data: {
        abClicksB: { increment: 1 },
      },
    });
  });
});

describe("Phase 14: Recurring Subscription Webhooks & Payouts", () => {
  it("extends course membership on invoice.paid webhook", async () => {
    const mockPrisma = {
      courseEnrollment: {
        findFirst: vi.fn().mockResolvedValue({
          id: "enr-1",
          buyerEmail: "subscriber@example.com",
          status: "ACTIVE",
          expiresAt: new Date("2026-11-01T00:00:00Z"),
        }),
        update: vi.fn().mockResolvedValue({ id: "enr-1", status: "ACTIVE" }),
      },
    };

    const webhookEvent = {
      type: "invoice.paid",
      subscriptionId: "sub_12345",
      customerEmail: "subscriber@example.com",
      nextBillingDate: "2026-12-01T00:00:00Z",
    };

    const result = await handleRecurringSubscriptionWebhook(webhookEvent, mockPrisma as any);
    expect(result.success).toBe(true);
    expect(result.action).toBe("EXTENDED");
    expect(mockPrisma.courseEnrollment.update).toHaveBeenCalled();
  });

  it("expires membership on customer.subscription.deleted webhook", async () => {
    const mockPrisma = {
      courseEnrollment: {
        findFirst: vi.fn().mockResolvedValue({
          id: "enr-1",
          buyerEmail: "subscriber@example.com",
          status: "ACTIVE",
        }),
        update: vi.fn().mockResolvedValue({ id: "enr-1", status: "EXPIRED" }),
      },
    };

    const webhookEvent = {
      type: "customer.subscription.deleted",
      subscriptionId: "sub_12345",
      customerEmail: "subscriber@example.com",
    };

    const result = await handleRecurringSubscriptionWebhook(webhookEvent, mockPrisma as any);
    expect(result.success).toBe(true);
    expect(result.action).toBe("EXPIRED");
    expect(mockPrisma.courseEnrollment.update).toHaveBeenCalledWith({
      where: { id: "enr-1" },
      data: { status: "EXPIRED" },
    });
  });

  it("processes automated payout and generates external transfer reference", async () => {
    const payoutReq = {
      id: "pay-1",
      userId: "user-1",
      amount: 450,
      currency: "SAR",
      payoutRail: "SARIE_INSTANT",
    };

    const result = await processAutomatedPayout(payoutReq as any, {
      iban: "SA0380000000608010167519",
      beneficiaryName: "Ammar Al-Najjar",
    });

    expect(result.success).toBe(true);
    expect(result.externalPayoutRef).toMatch(/^SARIE-TX-/);
    expect(result.status).toBe("TRANSFERRED");
  });
});
