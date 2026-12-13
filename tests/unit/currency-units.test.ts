import { describe, it, expect } from "vitest";
import {
  currencyDecimals,
  fromMinorUnits,
  normalizeCurrencyCode,
  toMajorUnits,
  toMinorUnits,
} from "@/shared/lib/currency-units";

describe("currency-units — ISO 4217 exponents", () => {
  it("maps two-, three-, and zero-decimal currencies", () => {
    expect(currencyDecimals("SAR")).toBe(2);
    expect(currencyDecimals("USD")).toBe(2);
    expect(currencyDecimals("KWD")).toBe(3);
    expect(currencyDecimals("BHD")).toBe(3);
    expect(currencyDecimals("OMR")).toBe(3);
    expect(currencyDecimals("JOD")).toBe(3);
    expect(currencyDecimals("JPY")).toBe(0);
    expect(currencyDecimals("KRW")).toBe(0);
  });

  it("normalizes codes and rejects malformed ones", () => {
    expect(normalizeCurrencyCode(" kwd ")).toBe("KWD");
    expect(() => normalizeCurrencyCode("US")).toThrow(/INVALID_CURRENCY_CODE/);
    expect(() => normalizeCurrencyCode("US1")).toThrow(/INVALID_CURRENCY_CODE/);
    expect(() => currencyDecimals("")).toThrow(/INVALID_CURRENCY_CODE/);
  });
});

describe("currency-units — toMinorUnits", () => {
  it("converts major units to gateway minor units", () => {
    expect(toMinorUnits("10.50", "SAR")).toBe(1050);
    expect(toMinorUnits(10.5, "SAR")).toBe(1050);
    expect(toMinorUnits("1.000", "KWD")).toBe(1000);
    expect(toMinorUnits(1, "KWD")).toBe(1000);
    expect(toMinorUnits("0.005", "BHD")).toBe(5);
    expect(toMinorUnits(100, "JPY")).toBe(100);
    expect(toMinorUnits("99.999", "OMR")).toBe(99999);
  });

  it("rounds HALF_UP away from zero without float drift", () => {
    expect(toMinorUnits("10.555", "SAR")).toBe(1056);
    expect(toMinorUnits("-10.555", "SAR")).toBe(-1056);
    expect(toMinorUnits(0.1 + 0.2, "USD")).toBe(30);
    expect(toMinorUnits("0.004", "SAR")).toBe(0);
    expect(toMinorUnits("0.005", "SAR")).toBe(1);
  });

  it("rejects non-finite, malformed, and oversized amounts", () => {
    expect(() => toMinorUnits(Number.NaN, "SAR")).toThrow(/INVALID_AMOUNT/);
    expect(() => toMinorUnits(Number.POSITIVE_INFINITY, "SAR")).toThrow(/INVALID_AMOUNT/);
    expect(() => toMinorUnits("", "SAR")).toThrow(/INVALID_AMOUNT/);
    expect(() => toMinorUnits("1,5", "SAR")).toThrow(/INVALID_AMOUNT/);
    expect(() => toMinorUnits("9".repeat(40), "SAR")).toThrow(/INVALID_AMOUNT/);
    expect(() => toMinorUnits("999999999999999999999", "SAR")).toThrow(/AMOUNT_OUT_OF_RANGE/);
  });
});

describe("currency-units — fromMinorUnits / toMajorUnits", () => {
  it("formats minor units with the exact currency precision", () => {
    expect(fromMinorUnits(1050, "SAR")).toBe("10.50");
    expect(fromMinorUnits(1000, "KWD")).toBe("1.000");
    expect(fromMinorUnits(100, "JPY")).toBe("100");
    expect(fromMinorUnits(-5, "BHD")).toBe("-0.005");
    expect(fromMinorUnits(0, "USD")).toBe("0.00");
  });

  it("rejects non-integer minor units", () => {
    expect(() => fromMinorUnits(10.5, "SAR")).toThrow(/INVALID_MINOR_UNITS/);
  });

  it("round-trips major units through minor units", () => {
    expect(toMajorUnits("10.505", "SAR")).toBe(10.51);
    expect(toMajorUnits("1.0004", "KWD")).toBe(1);
    expect(toMajorUnits("100", "JPY")).toBe(100);
    expect(toMajorUnits("-10.555", "SAR")).toBe(-10.56);
  });
});
