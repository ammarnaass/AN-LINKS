import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/shared/db";
import { POST as createProductPost } from "@/app/api/products/route";
import { PATCH as patchProduct } from "@/app/api/products/[id]/route";
import { getPublicProfileData } from "@/features/bio/services/profile.service";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/features/auth/server/auth.options", () => ({
  authOptions: {},
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    digitalProduct: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    consultationService: {
      findMany: vi.fn(),
    },
    paymentGateway: {
      findMany: vi.fn(),
    },
  },
}));

describe("Task 2: Bio Storefront Marketing Fields & Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists scarcity and order bump settings on POST /api/products", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: { id: "creator_1" },
    } as any);
    vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce([
      { id: "prod_bump" },
    ] as any);
    vi.mocked(prisma.digitalProduct.create).mockResolvedValueOnce({
      id: "prod_1",
      title: "دورة الاحتراف",
      isOrderBumpActive: true,
      orderBumpProductId: "prod_bump",
      bumpPrice: 29,
      isScarcityActive: true,
      flashSalePrice: 99,
      stockLimit: 25,
    } as any);

    const req = new NextRequest("http://localhost/api/products", {
      method: "POST",
      body: JSON.stringify({
        title: "دورة الاحتراف",
        price: 199,
        productType: "DIGITAL",
        fileUrl: "https://cdn.anlinks.dev/course.zip",
        isOrderBumpActive: true,
        orderBumpProductId: "prod_bump",
        bumpPrice: 29,
        bumpHeadline: "أضف قوالب جاهزة بسعر رمزي",
        isScarcityActive: true,
        flashSalePrice: 99,
        flashSaleEndsAt: "2026-12-31T23:59:59.000Z",
        stockLimit: 25,
      }),
    });

    const res = await createProductPost(req);
    expect(res.status).toBe(201);
    expect(prisma.digitalProduct.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isOrderBumpActive: true,
          orderBumpProductId: "prod_bump",
          bumpPrice: 29,
          isScarcityActive: true,
          flashSalePrice: 99,
          stockLimit: 25,
        }),
      })
    );
  });

  it("updates scarcity and order bump configuration on PATCH /api/products/[id]", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: { id: "creator_1" },
    } as any);
    vi.mocked(prisma.digitalProduct.findFirst).mockResolvedValueOnce({
      id: "prod_1",
      creatorId: "creator_1",
    } as any);
    vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce([
      { id: "prod_2" },
    ] as any);
    vi.mocked(prisma.digitalProduct.update).mockResolvedValueOnce({
      id: "prod_1",
      isScarcityActive: true,
      stockLimit: 15,
    } as any);

    const req = new NextRequest("http://localhost/api/products/prod_1", {
      method: "PATCH",
      body: JSON.stringify({
        isScarcityActive: true,
        flashSalePrice: 79,
        stockLimit: 15,
        isOrderBumpActive: true,
        orderBumpProductId: "prod_2",
        bumpPrice: 19,
      }),
    });

    const res = await patchProduct(req, { params: Promise.resolve({ id: "prod_1" }) });
    expect(res.status).toBe(200);
    expect(prisma.digitalProduct.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "prod_1" },
        data: expect.objectContaining({
          isScarcityActive: true,
          flashSalePrice: 79,
          stockLimit: 15,
          isOrderBumpActive: true,
          orderBumpProductId: "prod_2",
          bumpPrice: 19,
        }),
      })
    );
  });

  it("exposes bump metadata, scarcity fields, and active gateways in getPublicProfileData", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: "creator_1",
      username: "sara",
      isSuspended: false,
      profile: { displayName: "سارة", isPublished: true },
      links: [],
      socials: [],
    } as any);

    vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce([
      {
        id: "prod_main",
        title: "الكتاب الرئيسي",
        description: null,
        price: 149,
        currency: "SAR",
        productType: "DIGITAL",
        salesCount: 8,
        isOrderBumpActive: true,
        orderBumpProductId: "prod_addon",
        bumpPrice: 25,
        bumpHeadline: "ملف المتابعة التفاعلي",
        bumpDescription: "خصم 50% مع الكتاب",
        isScarcityActive: true,
        flashSalePrice: 99,
        flashSaleEndsAt: new Date("2026-12-30T00:00:00Z"),
        stockLimit: 20,
      },
      {
        id: "prod_addon",
        title: "ملف المتابعة التفاعلي PDF",
        description: null,
        price: 50,
        currency: "SAR",
        productType: "DIGITAL",
        salesCount: 2,
        isOrderBumpActive: false,
        orderBumpProductId: null,
        bumpPrice: null,
        bumpHeadline: null,
        bumpDescription: null,
        isScarcityActive: false,
        flashSalePrice: null,
        flashSaleEndsAt: null,
        stockLimit: null,
      },
    ] as any);
    vi.mocked(prisma.consultationService.findMany).mockResolvedValueOnce([]);
    vi.mocked(prisma.paymentGateway.findMany).mockResolvedValueOnce([
      { code: "mada", nameAr: "مدى", nameEn: "mada", isTestMode: true, supportedCurrencies: ["SAR"] },
      { code: "tabby", nameAr: "تابي", nameEn: "Tabby", isTestMode: true, supportedCurrencies: ["SAR", "AED"] },
    ] as any);

    const data = await getPublicProfileData("sara");
    expect(data).not.toBeNull();
    const main = data?.products.find((p) => p.id === "prod_main") as any;
    expect(main.isOrderBumpActive).toBe(true);
    expect(main.bumpProductTitle).toBe("ملف المتابعة التفاعلي PDF");
    expect(main.stockLimit).toBe(20);
    expect(main.flashSalePrice).toBe(99);
    expect((data as any).storeGateways).toHaveLength(2);
  });
});
