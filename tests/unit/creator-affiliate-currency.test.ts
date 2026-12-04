import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate.service";
import { notifyNewAffiliateCommission } from "@/features/notifications/server/web-push.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    affiliateLink: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    currencyConfig: {
      findMany: vi.fn(),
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

vi.mock("@/features/notifications/server/web-push.service", () => ({
  notifyNewAffiliateCommission: vi.fn().mockResolvedValue({ sent: 1, pruned: 0 }),
}));

function mockActiveLink() {
  vi.mocked(prisma.affiliateLink.findUnique).mockResolvedValueOnce({
    id: "link_fx_1",
    affiliateCode: "FX20",
    affiliateUserId: "aff_fx_1",
    isActive: true,
    customRate: null,
    program: {
      userId: "creator_fx_1",
      isEnabled: true,
      allowSelfReferrals: false,
      defaultCommissionRate: 20,
    },
  } as any);
}

describe("Affiliate Multi-Currency SAR Normalization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("converts USD commission to SAR using DB exchangeRateToUSD before incrementing totalEarnedSar", async () => {
    mockActiveLink();
    vi.mocked(prisma.currencyConfig.findMany).mockResolvedValueOnce([
      { code: "USD", exchangeRateToUSD: 1.0 },
      { code: "SAR", exchangeRateToUSD: 3.75 },
    ] as any);

    const mockConversion = {
      id: "conv_usd_1",
      linkId: "link_fx_1",
      orderId: "ord_usd_1",
      bookingId: null,
      grossAmount: 100,
      commissionRate: 20,
      commissionAmount: 20,
      currency: "USD",
      status: "APPROVED",
      createdAt: new Date(),
    };
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([mockConversion, {}, {}, {}] as any);

    const res = await recordAffiliateConversionIfAttributed({
      orderId: "ord_usd_1",
      creatorId: "creator_fx_1",
      grossAmount: 100,
      currency: "USD",
      refCode: "FX20",
    });

    expect(res?.commissionAmount).toBe(20);
    expect(res?.currency).toBe("USD");
    expect(prisma.affiliateLink.update).toHaveBeenCalledWith({
      where: { id: "link_fx_1" },
      data: {
        conversionsCount: { increment: 1 },
        totalEarnedSar: { increment: 75 },
      },
    });
    expect(notifyNewAffiliateCommission).toHaveBeenCalledWith("aff_fx_1", {
      amount: 75,
      linkCode: "FX20",
    });
  });

  it("converts EUR commission to SAR via USD cross-rate and rounds to 2 decimals", async () => {
    mockActiveLink();
    vi.mocked(prisma.currencyConfig.findMany).mockResolvedValueOnce([
      { code: "EUR", exchangeRateToUSD: 0.955 },
      { code: "SAR", exchangeRateToUSD: 3.7508 },
    ] as any);

    const mockConversion = {
      id: "conv_eur_1",
      linkId: "link_fx_1",
      orderId: "ord_eur_1",
      bookingId: null,
      grossAmount: 100,
      commissionRate: 20,
      commissionAmount: 20,
      currency: "EUR",
      status: "APPROVED",
      createdAt: new Date(),
    };
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([mockConversion, {}, {}, {}] as any);

    await recordAffiliateConversionIfAttributed({
      orderId: "ord_eur_1",
      creatorId: "creator_fx_1",
      grossAmount: 100,
      currency: "eur",
      refCode: "FX20",
    });

    // (20 / 0.955) * 3.7508 = 78.55078... -> 78.55
    expect(prisma.affiliateLink.update).toHaveBeenCalledWith({
      where: { id: "link_fx_1" },
      data: {
        conversionsCount: { increment: 1 },
        totalEarnedSar: { increment: 78.55 },
      },
    });
  });

  it("uses deterministic fallback rates when DB CurrencyConfig rows are absent", async () => {
    mockActiveLink();
    vi.mocked(prisma.currencyConfig.findMany).mockResolvedValueOnce([] as any);

    const mockConversion = {
      id: "conv_fb_1",
      linkId: "link_fx_1",
      orderId: "ord_fb_1",
      bookingId: null,
      grossAmount: 100,
      commissionRate: 20,
      commissionAmount: 20,
      currency: "USD",
      status: "APPROVED",
      createdAt: new Date(),
    };
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([mockConversion, {}, {}, {}] as any);

    await recordAffiliateConversionIfAttributed({
      orderId: "ord_fb_1",
      creatorId: "creator_fx_1",
      grossAmount: 100,
      currency: "USD",
      refCode: "FX20",
    });

    // 20 * 3.7508 = 75.016 -> 75.02
    expect(prisma.affiliateLink.update).toHaveBeenCalledWith({
      where: { id: "link_fx_1" },
      data: {
        conversionsCount: { increment: 1 },
        totalEarnedSar: { increment: 75.02 },
      },
    });
  });

  it("keeps SAR commission untouched without converting", async () => {
    mockActiveLink();
    const mockConversion = {
      id: "conv_sar_1",
      linkId: "link_fx_1",
      orderId: "ord_sar_1",
      bookingId: null,
      grossAmount: 150,
      commissionRate: 20,
      commissionAmount: 30,
      currency: "SAR",
      status: "APPROVED",
      createdAt: new Date(),
    };
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([mockConversion, {}, {}, {}] as any);

    await recordAffiliateConversionIfAttributed({
      orderId: "ord_sar_1",
      creatorId: "creator_fx_1",
      grossAmount: 150,
      currency: "SAR",
      refCode: "FX20",
    });

    expect(prisma.currencyConfig.findMany).not.toHaveBeenCalled();
    expect(prisma.affiliateLink.update).toHaveBeenCalledWith({
      where: { id: "link_fx_1" },
      data: {
        conversionsCount: { increment: 1 },
        totalEarnedSar: { increment: 30 },
      },
    });
  });

  it("awaits notifyNewAffiliateCommission with SAR-converted amount before returning", async () => {
    mockActiveLink();
    vi.mocked(prisma.currencyConfig.findMany).mockResolvedValueOnce([
      { code: "USD", exchangeRateToUSD: 1.0 },
      { code: "SAR", exchangeRateToUSD: 3.75 },
    ] as any);
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([
      { id: "conv_await_1", linkId: "link_fx_1", orderId: "ord_await_1", bookingId: null, grossAmount: 100, commissionRate: 20, commissionAmount: 20, currency: "USD", status: "APPROVED", createdAt: new Date() },
      {}, {}, {},
    ] as any);

    let pushSettled = false;
    vi.mocked(notifyNewAffiliateCommission).mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => { pushSettled = true; resolve({ configured: true, sent: 1, pruned: 0, failed: 0 }); }, 15))
    );

    await recordAffiliateConversionIfAttributed({
      orderId: "ord_await_1", creatorId: "creator_fx_1", grossAmount: 100, currency: "USD", refCode: "FX20",
    });

    expect(pushSettled).toBe(true);
    expect(notifyNewAffiliateCommission).toHaveBeenCalledWith("aff_fx_1", { amount: 75, linkCode: "FX20" });
  });
});
