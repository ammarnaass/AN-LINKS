import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { extractWebhookAmountCurrency } from "@/features/payments/server/psp-webhook-parsers.service";
import { assertExpectedPayment } from "@/features/payments/server/nfc-capture.helper";
import { calculateCommerceSettlement } from "@/features/payments/server/settlement.service";
import { CurrencyConverterWidget } from "@/shared/ui/CurrencyConverterWidget";
import { updateAdminCurrency } from "@/features/admin/server/financials/currencies.service";
import { prisma } from "@/shared/db";

vi.mock("@/shared/db", () => {
  const mockDb = {
    currencyConfig: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    financialAuditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  mockDb.$transaction.mockImplementation((fn: (tx: typeof mockDb) => unknown) => Promise.resolve(fn(mockDb)));
  return { prisma: mockDb };
});

vi.mock("@/shared/i18n", () => ({
  useTranslation: () => ({ locale: "en", direction: "ltr", t: (k: string) => k }),
}));

describe("Multi-Currency Hardening & Converter UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("parses Stripe/Moyasar minor units by ISO-4217 exponent instead of / 100", () => {
    const jpy = extractWebhookAmountCurrency("stripe", {
      data: { object: { amount_total: 1500, currency: "jpy" } },
    });
    expect(jpy).toEqual({ amount: 1500, currency: "JPY" });

    const kwd = extractWebhookAmountCurrency("stripe", {
      data: { object: { amount_total: 8200, currency: "kwd" } },
    });
    expect(kwd).toEqual({ amount: 8.2, currency: "KWD" });

    const sar = extractWebhookAmountCurrency("mada", {
      amount: 10050,
      currency: "sar",
    });
    expect(sar).toEqual({ amount: 100.5, currency: "SAR" });
  });

  it("enforces half-ULP capture tolerance safely on 0, 2, and 3 decimal currencies", () => {
    expect(() =>
      assertExpectedPayment(1500, "JPY", { paidAmount: 1499, paidCurrency: "JPY" })
    ).toThrow("WEBHOOK_AMOUNT_UNDERPAID");

    expect(() =>
      assertExpectedPayment(8.2, "KWD", { paidAmount: 8.198, paidCurrency: "KWD" })
    ).toThrow("WEBHOOK_AMOUNT_UNDERPAID");

    expect(() =>
      assertExpectedPayment(100, "SAR", { paidAmount: 100, paidCurrency: "SAR" })
    ).not.toThrow();
  });

  it("converts Stripe USD fixed fee into SAR settlement currency in calculateCommerceSettlement", () => {
    const settled = calculateCommerceSettlement({
      amount: 100,
      commissionRate: 10,
      gatewayFeePercentage: 2.9,
      gatewayFeeFixed: 1.0,
      gatewayFeeFixedCurrency: "USD",
      orderCurrency: "SAR",
      rates: { USD: 1.0, SAR: 3.75 },
    });
    // 2.9% of 100 = 2.90; fixed 1.0 USD -> 3.75 SAR => total gateway fee = 6.65 SAR
    expect(settled.gatewayFeeAmount).toBe(6.65);
    expect(settled.platformCommission).toBe(10);
    expect(settled.creatorNetAmount).toBe(83.35);
  });

  it("rejects modifying USD pivot rate and rejects setting inactive currency as official base", async () => {
    vi.mocked(prisma.currencyConfig.findUnique).mockResolvedValueOnce({
      code: "USD",
      isActive: true,
      isBaseCurrency: false,
    } as never);

    await expect(
      updateAdminCurrency("USD", { code: "USD", exchangeRateToUSD: 1.5 }, "admin_1")
    ).rejects.toThrow("1.0");

    vi.mocked(prisma.currencyConfig.findUnique).mockResolvedValueOnce({
      code: "EUR",
      isActive: false,
      isBaseCurrency: false,
    } as never);

    await expect(
      updateAdminCurrency("EUR", { code: "EUR", isBaseCurrency: true }, "admin_1")
    ).rejects.toThrow("معطّلة");
  });

  it("renders CurrencyConverterWidget with ISO decimals and cross-rate preview across directions", () => {
    const sampleCurrencies = [
      {
        code: "SAR",
        nameAr: "ريال سعودي",
        nameEn: "Saudi Riyal",
        symbol: "ر.س",
        symbolEn: "SAR",
        decimals: 2 as const,
        rate: 3.75,
        isBase: true,
        isRateLocked: false,
        fxRateSource: "SEED",
        fxRateUpdatedAt: null,
        countries: ["SA"],
      },
      {
        code: "KWD",
        nameAr: "دينار كويتي",
        nameEn: "Kuwaiti Dinar",
        symbol: "د.ك",
        symbolEn: "KWD",
        decimals: 3 as const,
        rate: 0.3075,
        isBase: false,
        isRateLocked: false,
        fxRateSource: "AUTO",
        fxRateUpdatedAt: null,
        countries: ["KW"],
      },
    ];

    const sarToKwdHtml = renderToStaticMarkup(
      React.createElement(CurrencyConverterWidget, {
        currencies: sampleCurrencies,
        officialCurrency: "SAR",
        initialFromCurrency: "SAR",
        initialToCurrency: "KWD",
        initialAmount: 100,
      })
    );
    expect(sarToKwdHtml).toContain("8.200 KWD");
    expect(sarToKwdHtml).toContain("Official Base");

    const kwdToSarHtml = renderToStaticMarkup(
      React.createElement(CurrencyConverterWidget, {
        currencies: sampleCurrencies,
        officialCurrency: "SAR",
        initialFromCurrency: "KWD",
        initialToCurrency: "SAR",
        initialAmount: 200,
      })
    );
    expect(kwdToSarHtml).toContain("2,439.02 SAR");
  });
});
