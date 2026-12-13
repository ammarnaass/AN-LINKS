import { describe, it, expect } from "vitest";
import { CURRENCIES_SEED } from "../../prisma/data/financials-gateways-currencies";
import { currencyDecimals, toMinorUnits } from "@/shared/lib/currency-units";

describe("currency config — ISO 4217 exponent", () => {
  it("seeds an exponent that matches the static ISO 4217 table", () => {
    for (const currency of CURRENCIES_SEED) {
      expect(currency.decimals, `seed exponent for ${currency.code}`).toBe(
        currencyDecimals(currency.code)
      );
    }
  });

  it("marks KWD as three-decimal and the rest of the seed as two-decimal", () => {
    const kwd = CURRENCIES_SEED.find((c) => c.code === "KWD");
    expect(kwd?.decimals).toBe(3);
    const others = CURRENCIES_SEED.filter((c) => c.code !== "KWD");
    expect(others.every((c) => c.decimals === 2)).toBe(true);
  });

  it("keeps every configured exponent within the database constraint range", () => {
    for (const currency of CURRENCIES_SEED) {
      expect(currency.decimals).toBeGreaterThanOrEqual(0);
      expect(currency.decimals).toBeLessThanOrEqual(3);
      expect(Number.isInteger(currency.decimals)).toBe(true);
    }
  });
});

describe("currency-units — decimals override", () => {
  it("uses the configured exponent when provided", () => {
    expect(currencyDecimals("KWD", 3)).toBe(3);
    expect(currencyDecimals("XYZ", 2)).toBe(2);
    expect(toMinorUnits("1.234", "XYZ", 3)).toBe(1234);
    expect(toMinorUnits("1.234", "XYZ")).toBe(123);
  });

  it("falls back to the ISO table when no override is given", () => {
    expect(currencyDecimals("KWD", null)).toBe(3);
    expect(currencyDecimals("KWD", undefined)).toBe(3);
  });

  it("rejects out-of-range or non-integer overrides", () => {
    expect(() => currencyDecimals("SAR", 4)).toThrow(/INVALID_CURRENCY_DECIMALS/);
    expect(() => currencyDecimals("SAR", -1)).toThrow(/INVALID_CURRENCY_DECIMALS/);
    expect(() => currencyDecimals("SAR", 2.5)).toThrow(/INVALID_CURRENCY_DECIMALS/);
  });
});
