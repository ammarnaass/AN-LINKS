import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  CurrencySpec,
  buildSpecMap,
  convertMoney,
  formatMoney,
  formatRatePreview,
  roundMoney,
  toleranceForCurrency,
} from "@/shared/lib/money";
import {
  getActiveCurrencyCatalog,
  syncLiveExchangeRates,
  toPublicCurrencyDTO,
} from "@/shared/server/currency-catalog.server";

vi.mock("@/shared/lib/financial-audit.server", () => ({
  logFinancialAudit: vi.fn().mockResolvedValue(undefined),
}));

const TEST_SPECS: CurrencySpec[] = [
  {
    code: "SAR",
    nameAr: "ريال سعودي",
    nameEn: "Saudi Riyal",
    symbol: "ر.س",
    symbolEn: "SAR",
    decimals: 2,
    exchangeRateToUSD: 3.75,
    isBaseCurrency: true,
    isActive: true,
  },
  {
    code: "KWD",
    nameAr: "دينار كويتي",
    nameEn: "Kuwaiti Dinar",
    symbol: "د.ك",
    symbolEn: "KWD",
    decimals: 3,
    exchangeRateToUSD: 0.3075,
    isBaseCurrency: false,
    isActive: true,
  },
  {
    code: "JPY",
    nameAr: "ين ياباني",
    nameEn: "Japanese Yen",
    symbol: "¥",
    symbolEn: "JPY",
    decimals: 0,
    exchangeRateToUSD: 150.0,
    isBaseCurrency: false,
    isActive: true,
  },
  {
    code: "USD",
    nameAr: "دولار أمريكي",
    nameEn: "US Dollar",
    symbol: "$",
    symbolEn: "USD",
    decimals: 2,
    exchangeRateToUSD: 1.0,
    isBaseCurrency: false,
    isActive: true,
    isRateLocked: true,
  },
];

describe("Pure Money Engine & Server Catalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("applies HALF_UP rounding respecting ISO-4217 0, 2, and 3 decimals", () => {
    expect(roundMoney(1.005, "USD")).toBe(1.01);
    expect(roundMoney(10.1235, "KWD", 3)).toBe(10.124);
    expect(roundMoney(199.5, "JPY", 0)).toBe(200);
    expect(roundMoney(199.4, "JPY", 0)).toBe(199);
    expect(roundMoney(-1.005, "SAR")).toBe(-1.01);
    expect(roundMoney(0, "SAR")).toBe(0);
  });

  it("computes half-ULP tolerance safely for 0, 2, and 3 decimal currencies", () => {
    expect(toleranceForCurrency("JPY", 0)).toBe(0.5);
    expect(toleranceForCurrency("SAR", 2)).toBe(0.005);
    expect(toleranceForCurrency("KWD", 3)).toBe(0.0005);
  });

  it("preserves exact identity conversion A -> A and converts across currencies in one rounding step", () => {
    const specMap = buildSpecMap(TEST_SPECS);
    expect(convertMoney({ amount: 123.456, fromCurrency: "KWD", toCurrency: "KWD", specs: specMap })).toBe(123.456);
    expect(convertMoney({ amount: 100, fromCurrency: "SAR", toCurrency: "KWD", specs: specMap })).toBe(8.2);
    expect(convertMoney({ amount: 10, fromCurrency: "USD", toCurrency: "JPY", specs: specMap })).toBe(1500);
    expect(convertMoney({ amount: 100, fromCurrency: "JPY", toCurrency: "KWD", specs: specMap })).toBe(0.205);
  });

  it("formats currency values and rate previews across ar and en locales", () => {
    const sar = TEST_SPECS[0];
    const kwd = TEST_SPECS[1];
    expect(formatMoney(100, kwd, "en")).toBe("100.000 KWD");
    expect(formatMoney(100, sar, "ar")).toContain("ر.س");
    expect(formatRatePreview("USD", "SAR", TEST_SPECS, undefined, "en")).toBe("1 USD = 3.75 SAR");
    expect(formatRatePreview("USD", "KWD", TEST_SPECS, undefined, "en")).toBe("1 USD = 0.3075 KWD");
  });

  it("resolves official baseCurrency from active DB specs and exports PublicCurrencyDTO", async () => {
    const mockDb = {
      currencyConfig: {
        findMany: vi.fn().mockResolvedValue([
          { code: "SAR", exchangeRateToUSD: 3.75, isBaseCurrency: false, isActive: true },
          { code: "AED", exchangeRateToUSD: 3.6725, isBaseCurrency: true, isActive: true },
        ]),
      },
    };
    const catalog = await getActiveCurrencyCatalog(mockDb);
    expect(catalog.baseCurrency).toBe("AED");
    expect(toPublicCurrencyDTO(catalog.baseSpec).isBase).toBe(true);
    expect(toPublicCurrencyDTO(catalog.baseSpec).decimals).toBe(2);
  });

  it("aborts syncLiveExchangeRates on upstream failure without writing fallback rates to DB", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 } as Response);

    const updateSpy = vi.fn();
    await expect(
      syncLiveExchangeRates("admin_1", {
        db: {
          currencyConfig: {
            findMany: vi.fn(),
            update: updateSpy,
          },
        },
      })
    ).rejects.toThrow("FOREX_UPSTREAM_HTTP_503");

    expect(updateSpy).not.toHaveBeenCalled();
    globalThis.fetch = originalFetch;
  });

  it("skips USD, rate-locked rows, and >25% swings unless force=true during sync", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: "success",
        rates: { USD: 1.0, SAR: 3.76, AED: 5.5, EGP: 55.0 },
      }),
    } as unknown as Response);

    const updateSpy = vi.fn().mockResolvedValue({});
    const mockDb = {
      currencyConfig: {
        findMany: vi.fn().mockResolvedValue([
          { code: "USD", exchangeRateToUSD: 1.0, isRateLocked: true },
          { code: "SAR", exchangeRateToUSD: 3.75, isRateLocked: false },
          { code: "AED", exchangeRateToUSD: 3.6725, isRateLocked: false }, // > 25% swing
          { code: "EGP", exchangeRateToUSD: 50.0, isRateLocked: true }, // locked
        ]),
        update: updateSpy,
      },
    };

    const res = await syncLiveExchangeRates("admin_1", { db: mockDb });
    expect(res.updatedCodes).toEqual(["SAR"]);
    expect(res.skipped.some((s) => s.code === "AED" && s.reason === "SWING_EXCEEDS_25_PERCENT")).toBe(true);
    expect(res.skipped.some((s) => s.code === "EGP" && s.reason === "RATE_LOCKED")).toBe(true);

    const forced = await syncLiveExchangeRates("admin_1", { db: mockDb, force: true });
    expect(forced.updatedCodes).toEqual(["SAR", "AED"]);
    globalThis.fetch = originalFetch;
  });
});
