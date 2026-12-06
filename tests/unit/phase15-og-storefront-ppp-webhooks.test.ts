import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateProfileMetadata } from "@/features/bio/services/profile.service";
import {
  convertAndFormatPrice,
  detectCurrencyFromCountry,
  resolveRegionalPppDiscount,
} from "@/features/scarcity/server/geo-pricing.service";
import { filterStorefrontProducts } from "@/features/bio/utils/store-filter";
import { runPaidOrderSideEffects } from "@/features/products/server/checkout-fulfillment.service";
import { issueCourseCertificate } from "@/features/courses/server/course-certificate.service";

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
    courseEnrollment: { findUnique: vi.fn() },
    digitalProduct: { findUnique: vi.fn() },
    courseCertificate: { upsert: vi.fn() },
  },
}));

describe("Phase 15: Dynamic OG Metadata & Storefront Filtering", () => {
  it("generates dynamic /api/og/[username] image metadata and summary_large_image card", () => {
    const meta = generateProfileMetadata({
      displayName: "عمار النجار",
      username: "ammar",
      bio: "خبير تسويق رقمي",
      avatarUrl: "https://cdn.example.com/avatar.jpg",
    });

    expect(meta.openGraph.images[0]).toBe("/api/og/ammar");
    expect(meta.twitter.card).toBe("summary_large_image");
    expect(meta.twitter.images[0]).toBe("/api/og/ammar");
  });

  it("filters storefront products by category and Arabic/English search query", () => {
    const items = [
      { id: "1", title: "دورة التجارة الإلكترونية", description: "منهج متكامل", productType: "COURSE" },
      { id: "2", title: "كتاب التسويق الذكي", description: "PDF", productType: "DIGITAL" },
      { id: "3", title: "دعم صانع المحتوى", description: "قهوة", productType: "TIP" },
      { id: "4", title: "جلسة فيديو حصرية", description: "خلف الكواليس", productType: "LOCKED_MEDIA" },
    ];

    expect(filterStorefrontProducts(items, { category: "ALL", query: "" })).toHaveLength(4);
    expect(filterStorefrontProducts(items, { category: "COURSE", query: "" }).map((i) => i.id)).toEqual(["1"]);
    expect(filterStorefrontProducts(items, { category: "ALL", query: "التسويق" }).map((i) => i.id)).toEqual(["2"]);
  });
});

describe("Phase 15: Multi-Currency & Purchasing Power Parity (PPP)", () => {
  it("supports EGP and JOD currency detection and conversion", () => {
    expect(detectCurrencyFromCountry("EG")).toBe("EGP");
    expect(detectCurrencyFromCountry("JO")).toBe("JOD");

    const egp = convertAndFormatPrice(100, "SAR", "EGP");
    expect(egp.targetCurrency).toBe("EGP");
    expect(egp.convertedPrice).toBeGreaterThan(100);
    expect(egp.isEstimated).toBe(true);
  });

  it("applies PPP regional discount only when enabled and buyer country qualifies", () => {
    const disabled = resolveRegionalPppDiscount("EG", 200, false);
    expect(disabled.discountAmount).toBe(0);
    expect(disabled.finalAmount).toBe(200);

    const gccBase = resolveRegionalPppDiscount("SA", 200, true);
    expect(gccBase.discountAmount).toBe(0);
    expect(gccBase.finalAmount).toBe(200);

    const egyptPpp = resolveRegionalPppDiscount("EG", 200, true);
    expect(egyptPpp.discountPercent).toBe(30);
    expect(egyptPpp.discountAmount).toBe(60);
    expect(egyptPpp.finalAmount).toBe(140);
    expect(egyptPpp.tierLabel).toBeTruthy();
  });
});

describe("Phase 15: Outbound LMS & Certificate Webhooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("dispatches course.enrolled webhook alongside order.completed for COURSE purchases", async () => {
    mockProvisionCourseEnrollment.mockResolvedValue({
      enrollmentId: "enr-1",
      portalUrl: "/learn/prod-1?token=abc",
    });

    await runPaidOrderSideEffects({
      orderId: "ord-1",
      createdAt: new Date("2026-11-29T10:00:00Z"),
      creatorId: "creator-1",
      productId: "prod-1",
      productTitle: "دورة البرمجة",
      productType: "COURSE",
      buyerEmail: "student@example.com",
      amount: 299,
      currency: "SAR",
      gatewayCode: "mada",
      isSandbox: false,
      hasOrderBump: false,
    });

    const eventsDispatched = mockEnqueueWebhookEvent.mock.calls.map((c) => c[0].event);
    expect(eventsDispatched).toContain("order.completed");
    expect(eventsDispatched).toContain("course.enrolled");
  });

  it("dispatches course.completed webhook when verified certificate is issued", async () => {
    const { prisma } = await import("@/shared/db");
    vi.mocked(prisma.courseEnrollment.findUnique).mockResolvedValue({
      id: "enr-1",
      productId: "prod-1",
      buyerEmail: "student@example.com",
      status: "ACTIVE",
      expiresAt: null,
      completedLessonIds: ["lesson-1"],
    } as any);

    vi.mocked(prisma.digitalProduct.findUnique).mockResolvedValue({
      id: "prod-1",
      creatorId: "creator-1",
      title: "دورة البرمجة",
      courseModules: [{ lessons: [{ id: "lesson-1" }] }],
    } as any);

    vi.mocked(prisma.courseCertificate.upsert).mockResolvedValue({
      id: "cert-1",
      certificateCode: "ANL-CERT-1234",
      productId: "prod-1",
      studentEmail: "student@example.com",
      studentName: "طالب مجتهد",
      courseTitle: "دورة البرمجة",
    } as any);

    await issueCourseCertificate("prod-1", "raw-token-123", "طالب مجتهد");

    expect(mockEnqueueWebhookEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        creatorId: "creator-1",
        event: "course.completed",
        payload: expect.objectContaining({
          certificateCode: "ANL-CERT-1234",
          studentEmail: "student@example.com",
          productId: "prod-1",
        }),
      })
    );
  });
});
