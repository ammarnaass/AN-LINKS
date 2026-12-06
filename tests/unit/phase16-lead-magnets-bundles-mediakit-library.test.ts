import { describe, it, expect, vi, beforeEach } from "vitest";
import { fulfillBundleDeliverables } from "@/features/products/server/bundle-fulfillment.service";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
import { getCreatorMediaKitData } from "@/features/bio/services/media-kit.service";
import {
  createBuyerLibraryToken,
  verifyBuyerLibraryToken,
  getBuyerPurchasedOrders,
} from "@/features/orders/server/buyer-library.service";
import { prisma } from "@/shared/db";

const mockEnqueueWebhookEvent = vi.fn().mockResolvedValue([]);
const mockProvisionCourseEnrollment = vi.fn();

vi.mock("@/features/webhooks/server", () => ({
  enqueueWebhookEvent: (...args: any[]) => mockEnqueueWebhookEvent(...args),
}));

vi.mock("@/features/courses/server/course-enrollment.service", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    provisionCourseEnrollment: (...args: any[]) => mockProvisionCourseEnrollment(...args),
  };
});

vi.mock("@/features/affiliate/server/creator-affiliate.service", () => ({
  recordAffiliateConversionIfAttributed: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewSale: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/notifications/server/whatsapp-cloud.service", () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/crm/server/audience-crm.service", () => ({
  upsertAudienceCustomer: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    link: { aggregate: vi.fn(), count: vi.fn() },
    linkClick: { groupBy: vi.fn() },
    productReview: { aggregate: vi.fn() },
    digitalProduct: { findMany: vi.fn(), count: vi.fn() },
    digitalOrder: { findMany: vi.fn() },
    creatorSubscriber: { upsert: vi.fn() },
    courseEnrollment: { findMany: vi.fn() },
  },
}));

describe("Phase 16: Free Lead Magnets & Product Bundles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("auto-subscribes buyer and emits lead.collected webhook on LEAD_MAGNET delivery", async () => {
    vi.mocked(prisma.creatorSubscriber.upsert).mockResolvedValue({ id: "sub-1" } as any);

    await runPaidOrderSideEffects({
      orderId: "ord-free-1",
      createdAt: new Date(),
      creatorId: "creator-1",
      productId: "prod-lead-1",
      productTitle: "دليل التجارة المجاني",
      productType: "LEAD_MAGNET",
      buyerEmail: "lead@example.com",
      amount: 0,
      currency: "SAR",
      gatewayCode: "free",
      isSandbox: false,
      hasOrderBump: false,
      deliveryUrl: "/api/products/download/prod-lead-1?token=xyz",
    });

    expect(prisma.creatorSubscriber.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { creatorId_email: { creatorId: "creator-1", email: "lead@example.com" } },
      })
    );
    const events = mockEnqueueWebhookEvent.mock.calls.map((c) => c[0].event);
    expect(events).toContain("lead.collected");
  });

  it("fulfills all digital downloads and courses included in a BUNDLE product", async () => {
    vi.mocked(prisma.digitalProduct.findMany).mockResolvedValue([
      {
        id: "child-ebook",
        title: "كتاب التصميم",
        productType: "DIGITAL",
        vaultAssetKey: "vault/creator-1/design.pdf",
        fileUrl: null,
      },
      {
        id: "child-course",
        title: "دورة الاحتراف",
        productType: "COURSE",
        vaultAssetKey: null,
        fileUrl: null,
      },
    ] as any);

    mockProvisionCourseEnrollment.mockResolvedValue({
      enrollmentId: "enr-bundle-1",
      portalUrl: "/learn/child-course?token=bundleTok",
    });

    const deliverables = await fulfillBundleDeliverables({
      creatorId: "creator-1",
      bundleProductIds: ["child-ebook", "child-course"],
      buyerEmail: "buyer@example.com",
      orderId: "ord-bundle-1",
    });

    expect(deliverables).toHaveLength(2);
    expect(deliverables[0].accessUrl).toContain("/api/products/download/child-ebook");
    expect(deliverables[1].accessUrl).toBe("/learn/child-course?token=bundleTok");
  });
});

describe("Phase 16: Live Auto-Updating Media Kit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("aggregates verified live clicks, countries, devices, and reviews for creator media kit", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "creator-1",
      username: "ammar",
      isSuspended: false,
      profile: {
        displayName: "عمار النجار",
        bio: "صانع محتوى تقني",
        avatarUrl: null,
        location: "الرياض، السعودية",
        accentColor: "#4edea3",
        badgeEnabled: true,
        isPublished: true,
      },
      socials: [{ id: "s1", network: "instagram", url: "https://instagram.com/ammar" }],
    } as any);

    vi.mocked(prisma.link.aggregate).mockResolvedValue({ _sum: { clicksCount: 14250 } } as any);
    vi.mocked(prisma.link.count).mockResolvedValue(7);
    vi.mocked(prisma.digitalProduct.count).mockResolvedValue(4);
    vi.mocked(prisma.productReview.aggregate).mockResolvedValue({
      _avg: { rating: 4.9 },
      _count: { _all: 32 },
    } as any);
    vi.mocked(prisma.linkClick.groupBy)
      .mockResolvedValueOnce([
        { country: "SA", _count: { _all: 900 } },
        { country: "AE", _count: { _all: 300 } },
      ] as any)
      .mockResolvedValueOnce([
        { device: "MOBILE", _count: { _all: 1050 } },
        { device: "DESKTOP", _count: { _all: 150 } },
      ] as any);

    const kit = await getCreatorMediaKitData("ammar");
    expect(kit).not.toBeNull();
    expect(kit!.stats.totalClicks).toBe(14250);
    expect(kit!.stats.averageRating).toBe(4.9);
    expect(kit!.topCountries[0].country).toBe("SA");
    expect(kit!.topDevices[0].device).toBe("MOBILE");
  });
});

describe("Phase 16: Buyer Self-Service Purchase Library", () => {
  it("signs and verifies HMAC buyer library tokens and blocks tampered tokens", () => {
    const token = createBuyerLibraryToken("Buyer@Example.com");
    const verified = verifyBuyerLibraryToken(token);
    expect(verified.valid).toBe(true);
    expect(verified.email).toBe("buyer@example.com");

    const tampered = `${token.slice(0, -3)}xxx`;
    expect(verifyBuyerLibraryToken(tampered).valid).toBe(false);
  });

  it("returns fresh vault URLs, course links, and ZATCA receipt links for verified buyer", async () => {
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValue([
      {
        id: "ord-100",
        productId: "prod-pdf",
        amount: 99,
        currency: "SAR",
        createdAt: new Date("2026-11-28T12:00:00Z"),
        deliveryUrl: null,
        product: {
          title: "قالب الإنتاجية",
          productType: "DIGITAL",
          vaultAssetKey: "vault/c1/template.zip",
          fileUrl: null,
        },
      },
    ] as any);

    const items = await getBuyerPurchasedOrders("buyer@example.com");
    expect(items).toHaveLength(1);
    expect(items[0].downloadUrl).toContain("/api/products/download/prod-pdf");
    expect(items[0].receiptUrl).toContain("/api/orders/ord-100/receipt?token=");
  });
});
