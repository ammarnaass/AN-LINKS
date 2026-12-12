import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { prisma } from "@/shared/db";
import {
  normalizeAffiliateCode,
  getOrCreateAffiliateProgram,
  createAffiliateLink,
  resolveAffiliateDestinationUrl,
  recordAffiliateClick,
  recordAffiliateConversionIfAttributed,
} from "@/features/affiliate/server/creator-affiliate.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    creatorAffiliateProgram: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    affiliateLink: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    affiliateConversion: {
      create: vi.fn(),
    },
    creatorLedgerEntry: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe("Creator Affiliate Mesh Service", () => {
  const originalNextAuthUrl = process.env.NEXTAUTH_URL;
  const originalPublicAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXTAUTH_URL = "https://anlinks.dev";
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  afterEach(() => {
    if (originalNextAuthUrl === undefined) delete process.env.NEXTAUTH_URL;
    else process.env.NEXTAUTH_URL = originalNextAuthUrl;
    if (originalPublicAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = originalPublicAppUrl;
  });

  describe("normalizeAffiliateCode", () => {
    it("cleans and converts code to uppercase", () => {
      expect(normalizeAffiliateCode(" ahmad20 ")).toBe("AHMAD20");
      expect(normalizeAffiliateCode("vip-deal_50#")).toBe("VIP-DEAL_50");
    });
  });

  describe("getOrCreateAffiliateProgram", () => {
    it("returns existing program if present", async () => {
      const mockProgram = {
        id: "prog_1",
        userId: "creator_1",
        isEnabled: true,
        defaultCommissionRate: 25.0,
        cookieDurationDays: 30,
        allowSelfReferrals: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      vi.mocked(prisma.creatorAffiliateProgram.findUnique).mockResolvedValueOnce(mockProgram as any);

      const res = await getOrCreateAffiliateProgram("creator_1");
      expect(res.id).toBe("prog_1");
      expect(res.defaultCommissionRate).toBe(25.0);
    });

    it("creates default program if not exists", async () => {
      vi.mocked(prisma.creatorAffiliateProgram.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.creatorAffiliateProgram.create).mockResolvedValueOnce({
        id: "prog_new",
        userId: "creator_2",
        isEnabled: true,
        defaultCommissionRate: 20.0,
        cookieDurationDays: 30,
        allowSelfReferrals: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const res = await getOrCreateAffiliateProgram("creator_2");
      expect(res.id).toBe("prog_new");
      expect(res.defaultCommissionRate).toBe(20.0);
    });
  });

  describe("createAffiliateLink", () => {
    it("rejects code shorter than 3 chars", async () => {
      await expect(
        createAffiliateLink({
          affiliateUserId: "aff_1",
          creatorUsername: "creator",
          affiliateCode: "ab",
        })
      ).rejects.toThrow("رمز الإحالة يجب أن يحتوي على 3 خانات على الأقل");
    });

    it("creates unique affiliate link when program is active", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: "creator_1",
        username: "ahmad",
      } as any);
      vi.mocked(prisma.creatorAffiliateProgram.findUnique).mockResolvedValueOnce({
        id: "prog_1",
        userId: "creator_1",
        isEnabled: true,
        defaultCommissionRate: 20.0,
        cookieDurationDays: 30,
        allowSelfReferrals: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);
      vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.affiliateLink.create).mockResolvedValueOnce({
        id: "link_123",
        programId: "prog_1",
        affiliateUserId: "aff_1",
        affiliateCode: "AHMAD30",
        targetType: "BIO",
        targetId: null,
        customRate: null,
        clicksCount: 0,
        conversionsCount: 0,
        totalEarnedSar: 0,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const link = await createAffiliateLink({
        affiliateUserId: "aff_1",
        creatorUsername: "ahmad",
        affiliateCode: "ahmad30",
      });

      expect(link.id).toBe("link_123");
      expect(link.affiliateCode).toBe("AHMAD30");
      expect(link.referralUrl).toBe("https://anlinks.dev/ref/AHMAD30");
    });
  });

  describe("resolveAffiliateDestinationUrl", () => {
    it("resolves bio destination", async () => {
      const url = await resolveAffiliateDestinationUrl({ targetType: "BIO" }, "sami");
      expect(url).toBe("https://anlinks.dev/sami");
    });

    it("resolves product destination", async () => {
      const url = await resolveAffiliateDestinationUrl(
        { targetType: "PRODUCT", targetId: "prod_99" },
        "sami"
      );
      expect(url).toBe("https://anlinks.dev/sami?product=prod_99");
    });

    it("resolves service destination", async () => {
      const url = await resolveAffiliateDestinationUrl(
        { targetType: "SERVICE", targetId: "srv_88" },
        "sami"
      );
      expect(url).toBe("https://anlinks.dev/sami?service=srv_88");
    });
  });

  describe("recordAffiliateClick", () => {
    it("increments click and returns destination url", async () => {
      vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce({
        id: "link_click",
        affiliateCode: "DEAL10",
        isActive: true,
        targetType: "BIO",
        program: {
          isEnabled: true,
          user: { username: "nasser" },
        },
      } as any);
      vi.mocked(prisma.affiliateLink.update).mockResolvedValueOnce({} as any);

      const dest = await recordAffiliateClick("deal10");
      expect(dest).toBe("https://anlinks.dev/nasser");
      expect(prisma.affiliateLink.update).toHaveBeenCalledWith({
        where: { id: "link_click" },
        data: { clicksCount: { increment: 1 } },
      });
    });
  });

  describe("recordAffiliateConversionIfAttributed", () => {
    it("returns null if no ref code", async () => {
      const res = await recordAffiliateConversionIfAttributed({
        creatorId: "creator_1",
        grossAmount: 100,
        refCode: null,
      });
      expect(res).toBeNull();
    });

    it("blocks self-referral when not allowed", async () => {
      vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce({
        id: "link_self",
        affiliateCode: "SELF20",
        affiliateUserId: "creator_1",
        isActive: true,
        program: {
          userId: "creator_1",
          isEnabled: true,
          allowSelfReferrals: false,
          defaultCommissionRate: 20,
        },
      } as any);

      const res = await recordAffiliateConversionIfAttributed({
        creatorId: "creator_1",
        grossAmount: 200,
        refCode: "SELF20",
      });
      expect(res).toBeNull();
    });

    it("records conversion, updates earnings, and credits affiliate ledger", async () => {
      vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce({
        id: "link_valid",
        affiliateCode: "PARTNER20",
        affiliateUserId: "affiliate_user_99",
        isActive: true,
        customRate: null,
        program: {
          userId: "creator_1",
          isEnabled: true,
          allowSelfReferrals: false,
          defaultCommissionRate: 20,
        },
      } as any);

      const mockConversion = {
        id: "conv_1",
        linkId: "link_valid",
        orderId: "ord_100",
        bookingId: null,
        grossAmount: 150,
        commissionRate: 20,
        commissionAmount: 30,
        currency: "SAR",
        status: "APPROVED",
        createdAt: new Date(),
      };

      vi.mocked(prisma.$transaction).mockResolvedValueOnce([mockConversion, {}, {}] as any);

      const res = await recordAffiliateConversionIfAttributed({
        orderId: "ord_100",
        creatorId: "creator_1",
        grossAmount: 150,
        refCode: "PARTNER20",
      });

      expect(res).not.toBeNull();
      expect(res?.commissionAmount).toBe(30);
      expect(res?.status).toBe("APPROVED");
    });
  });
});
