import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { validateCreatorCoupon } from "@/features/products/server/creator-coupon.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    creatorCoupon: {
      findUnique: vi.fn(),
    },
  },
}));

describe("Phase 11 Task 3: Creator Store Coupons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calculates PERCENT discount accurately", async () => {
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_1",
      creatorId: "cr_1",
      productId: null,
      code: "EID20",
      discountType: "PERCENT",
      discountValue: 20,
      maxUses: 50,
      usedCount: 5,
      expiresAt: null,
      isActive: true,
    } as any);

    const res = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: " eid20 ",
      originalAmount: 250,
    });

    expect(res).toEqual({
      valid: true,
      couponId: "cpn_1",
      code: "EID20",
      discountAmount: 50,
      finalAmount: 200,
    });
  });

  it("clamps FIXED discount at zero without negative total", async () => {
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_2",
      creatorId: "cr_1",
      productId: "prod_1",
      code: "SAVE100",
      discountType: "FIXED",
      discountValue: 100,
      maxUses: null,
      usedCount: 0,
      expiresAt: null,
      isActive: true,
    } as any);

    const res = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: "SAVE100",
      originalAmount: 70,
    });

    expect(res).toMatchObject({
      valid: true,
      discountAmount: 70,
      finalAmount: 0,
    });
  });

  it("rejects expired, maxed-out, or product-mismatched coupons", async () => {
    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_exp",
      creatorId: "cr_1",
      productId: null,
      code: "OLD",
      discountType: "PERCENT",
      discountValue: 10,
      maxUses: null,
      usedCount: 0,
      expiresAt: new Date("2020-01-01T00:00:00Z"),
      isActive: true,
    } as any);

    const exp = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: "OLD",
      originalAmount: 100,
    });
    expect(exp.valid).toBe(false);

    vi.mocked(prisma.creatorCoupon.findUnique).mockResolvedValueOnce({
      id: "cpn_max",
      creatorId: "cr_1",
      productId: "prod_other",
      code: "VIP",
      discountType: "PERCENT",
      discountValue: 15,
      maxUses: 1,
      usedCount: 1,
      expiresAt: null,
      isActive: true,
    } as any);

    const mismatch = await validateCreatorCoupon({
      creatorId: "cr_1",
      productId: "prod_1",
      code: "VIP",
      originalAmount: 100,
    });
    expect(mismatch.valid).toBe(false);
  });
});
