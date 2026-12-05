import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { createVerifiedProductReview } from "@/features/products/server/product-reviews.service";
import { processAbandonedCheckoutsRecovery } from "@/features/products/server/checkout-recovery.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    digitalOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    productReview: {
      upsert: vi.fn(),
    },
  },
}));

vi.mock("@/shared/lib/mailer", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/notifications/server/whatsapp-cloud.service", () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue({ sent: true }),
}));

describe("Phase 11 Task 4: Verified Product Reviews & Abandoned Checkout Recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects reviews without a verified paid order for the product", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce(null);

    await expect(
      createVerifiedProductReview({
        productId: "prod_1",
        creatorId: "cr_1",
        buyerEmail: "fake@example.com",
        buyerName: "زائر",
        rating: 5,
        comment: "تقييم غير حقيقي",
      })
    ).rejects.toThrow(/شراء/i);
  });

  it("stores verified product review when buyer has a paid order", async () => {
    vi.mocked(prisma.digitalOrder.findFirst).mockResolvedValueOnce({
      id: "ord_paid_1",
    } as any);
    vi.mocked(prisma.productReview.upsert).mockResolvedValueOnce({
      id: "rev_1",
      rating: 5,
      isVerified: true,
    } as any);

    const review = await createVerifiedProductReview({
      productId: "prod_1",
      creatorId: "cr_1",
      buyerEmail: "Buyer@Example.com",
      buyerName: "سارة",
      rating: 5,
      comment: "محتوى رائع ومفيد جداً",
    });

    expect(review.isVerified).toBe(true);
    expect(prisma.productReview.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { productId_buyerEmail: { productId: "prod_1", buyerEmail: "buyer@example.com" } },
      })
    );
  });

  it("dispatches recovery notifications once for eligible PENDING orders and marks recoverySentAt", async () => {
    vi.mocked(prisma.digitalOrder.findMany).mockResolvedValueOnce([
      {
        id: "ord_pend_1",
        buyerEmail: "pending@example.com",
        buyerPhone: null,
        amount: 99,
        currency: "SAR",
        creatorId: "cr_1",
        product: { title: "دليل التجارة", creatorId: "cr_1" },
      },
    ] as any);
    vi.mocked(prisma.digitalOrder.updateMany).mockResolvedValueOnce({ count: 1 } as any);

    const res = await processAbandonedCheckoutsRecovery({
      creatorId: "cr_1",
      creatorUsername: "ahmad",
    });

    expect(res.sentCount).toBe(1);
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
    expect(prisma.digitalOrder.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "ord_pend_1", recoverySentAt: null },
        data: expect.objectContaining({ recoverySentAt: expect.any(Date) }),
      })
    );
  });
});
