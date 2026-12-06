import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { afterMock } = vi.hoisted(() => ({
  afterMock: vi.fn(),
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: afterMock,
  };
});

vi.mock("@/shared/db", () => ({
  prisma: {
    link: { findUnique: vi.fn() },
    creatorSubscriber: { upsert: vi.fn() },
  },
}));

vi.mock("@/features/analytics/services/tracking.service", () => ({
  recordLinkClick: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/links/server/link-ab.service", () => ({
  resolveLinkVariant: vi.fn((link: any) => ({
    url: link.abVariantUrl || link.url,
    variant: "B" as const,
  })),
  recordVariantClickTx: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/features/crm/server/audience-crm.service", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewSale: vi.fn().mockResolvedValue({ sent: 1, pruned: 0 }),
}));

vi.mock("@/features/notifications/server/whatsapp-cloud.service", () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/affiliate/server/creator-affiliate.service", () => ({
  recordAffiliateConversionIfAttributed: vi.fn().mockResolvedValue(null),
}));

import { runInBackground } from "@/shared/lib/background-task";
import { prisma } from "@/shared/db";
import { recordLinkClick } from "@/features/analytics/services/tracking.service";
import { recordVariantClickTx } from "@/features/links/server/link-ab.service";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { notifyNewSale } from "@/features/notifications/server/web-push.service";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate.service";
import { GET as handleGoRedirect } from "@/app/go/[id]/route";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";

describe("Serverless background scheduling with Next.js after()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("schedules tasks via after() inside Next.js request scope and catches async failures", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    const work = vi.fn().mockResolvedValue("ok");
    await runInBackground(work);

    expect(afterMock).toHaveBeenCalledTimes(1);
    expect(work).not.toHaveBeenCalled();

    await scheduled[0]();
    expect(work).toHaveBeenCalledTimes(1);

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = vi.fn().mockRejectedValue(new Error("boom"));
    await runInBackground(failing);
    await expect(scheduled[1]()).resolves.toBeUndefined();
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it("falls back to awaited execution when after() throws outside Next.js request scope", async () => {
    afterMock.mockImplementation(() => {
      throw new Error("`after` was called outside a request scope.");
    });

    let completed = false;
    await runInBackground(async () => {
      await Promise.resolve();
      completed = true;
    });

    expect(completed).toBe(true);
  });

  it("schedules /go/[id] click and A/B tracking inside after() without blocking redirect", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    vi.mocked(prisma.link.findUnique).mockResolvedValueOnce({
      id: "link_ab_1",
      url: "https://example.com/a",
      isActive: true,
      isArchived: false,
      pinCode: null,
      platformId: "plat_1",
      abTestEnabled: true,
      abVariantUrl: "https://example.com/b",
      scheduleStartAt: null,
      scheduleEndAt: null,
      user: { isSuspended: false, profile: { isPublished: true } },
      platform: { isEnabled: true },
    } as any);

    const req = new NextRequest("http://localhost:3000/go/link_ab_1?utm_source=ig", {
      headers: { "user-agent": "Mozilla/5.0", "cf-ipcountry": "SA" },
    });

    const res = await handleGoRedirect(req, { params: Promise.resolve({ id: "link_ab_1" }) });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("https://example.com/b");
    expect(afterMock).toHaveBeenCalledTimes(2);
    expect(recordLinkClick).not.toHaveBeenCalled();
    expect(recordVariantClickTx).not.toHaveBeenCalled();

    for (const fn of scheduled) {
      await fn();
    }
    expect(recordLinkClick).toHaveBeenCalledTimes(1);
    expect(recordVariantClickTx).toHaveBeenCalledWith(prisma, "link_ab_1", "B");
  });

  it("schedules checkout post-payment side effects via after() while awaiting outbox enqueues", async () => {
    const scheduled: Array<() => Promise<unknown>> = [];
    afterMock.mockImplementation((fn: () => Promise<unknown>) => {
      scheduled.push(fn);
    });

    await runPaidOrderSideEffects({
      orderId: "ord_1",
      createdAt: new Date("2026-12-03T10:00:00Z"),
      creatorId: "creator_1",
      whatsappEnabled: true,
      productId: "prod_1",
      productTitle: "منتج رقمي",
      productType: "DIGITAL",
      buyerEmail: "buyer@example.com",
      buyerPhone: "+966500000000",
      amount: 100,
      currency: "SAR",
      gatewayCode: "moyasar",
      isSandbox: false,
      hasOrderBump: false,
      affiliateCode: "REF1",
      deliveryUrl: "https://cdn.example.com/file.pdf",
    });

    // Critical webhook outbox enqueue completed before returning
    expect(enqueueWebhookEvent).toHaveBeenCalledWith(
      expect.objectContaining({ event: "order.completed", creatorId: "creator_1" })
    );
    // Non-critical notifications & analytics deferred to after()
    expect(afterMock.mock.calls.length).toBeGreaterThanOrEqual(4);
    expect(notifyNewSale).not.toHaveBeenCalled();
    expect(sendWhatsAppMessage).not.toHaveBeenCalled();
    expect(upsertAudienceCustomer).not.toHaveBeenCalled();
    expect(recordAffiliateConversionIfAttributed).not.toHaveBeenCalled();

    for (const fn of scheduled) {
      await fn();
    }
    expect(upsertAudienceCustomer).toHaveBeenCalledTimes(1);
    expect(notifyNewSale).toHaveBeenCalledTimes(1);
    expect(sendWhatsAppMessage).toHaveBeenCalledTimes(1);
    expect(recordAffiliateConversionIfAttributed).toHaveBeenCalledTimes(1);
  });
});
