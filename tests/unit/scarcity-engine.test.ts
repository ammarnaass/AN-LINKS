import { describe, it, expect } from "vitest";
import {
  detectCurrencyFromCountry,
  calculateRemainingTime,
  convertAndFormatPrice,
} from "@/features/scarcity/server/geo-pricing.service";

describe("Dynamic Scarcity and Geo-Pricing Engine", () => {
  describe("detectCurrencyFromCountry", () => {
    it("maps GCC country codes to regional currencies", () => {
      expect(detectCurrencyFromCountry("SA")).toBe("SAR");
      expect(detectCurrencyFromCountry("AE")).toBe("AED");
      expect(detectCurrencyFromCountry("KW")).toBe("KWD");
      expect(detectCurrencyFromCountry("QA")).toBe("QAR");
      expect(detectCurrencyFromCountry("BH")).toBe("BHD");
      expect(detectCurrencyFromCountry("OM")).toBe("OMR");
    });

    it("maps US/GB to USD and defaults to SAR", () => {
      expect(detectCurrencyFromCountry("US")).toBe("USD");
      expect(detectCurrencyFromCountry("GB")).toBe("USD");
      expect(detectCurrencyFromCountry("UNKNOWN")).toBe("SAR");
      expect(detectCurrencyFromCountry(null)).toBe("SAR");
    });
  });

  describe("calculateRemainingTime", () => {
    it("calculates positive remaining time accurately", () => {
      const now = new Date("2026-11-27T12:00:00Z");
      const endsAt = new Date("2026-11-27T14:30:15Z");

      const time = calculateRemainingTime(endsAt, now);
      expect(time.isExpired).toBe(false);
      expect(time.hours).toBe(2);
      expect(time.minutes).toBe(30);
      expect(time.seconds).toBe(15);
      expect(time.totalSeconds).toBe(2 * 3600 + 30 * 60 + 15);
    });

    it("returns isExpired: true when endsAt is in the past", () => {
      const now = new Date("2026-11-27T12:00:00Z");
      const endsAt = new Date("2026-11-27T10:00:00Z");

      const time = calculateRemainingTime(endsAt, now);
      expect(time.isExpired).toBe(true);
      expect(time.totalSeconds).toBe(0);
      expect(time.hours).toBe(0);
      expect(time.minutes).toBe(0);
      expect(time.seconds).toBe(0);
    });
  });

  describe("convertAndFormatPrice", () => {
    it("keeps price intact when from and to currencies match", () => {
      const res = convertAndFormatPrice(100, "SAR", "SAR");
      expect(res.convertedPrice).toBe(100);
      expect(res.targetCurrency).toBe("SAR");
      expect(res.isEstimated).toBe(false);
      expect(res.formattedText).toContain("ر.س");
    });

    it("converts SAR to USD accurately with estimated flag", () => {
      const res = convertAndFormatPrice(100, "SAR", "USD");
      // 100 * 0.267 = 26.7
      expect(res.convertedPrice).toBe(26.7);
      expect(res.targetCurrency).toBe("USD");
      expect(res.isEstimated).toBe(true);
      expect(res.formattedText).toContain("$");
    });

    it("converts SAR to AED and KWD accurately", () => {
      const resAed = convertAndFormatPrice(100, "SAR", "AED");
      expect(resAed.convertedPrice).toBe(98);
      expect(resAed.targetCurrency).toBe("AED");

      const resKwd = convertAndFormatPrice(100, "SAR", "KWD");
      expect(resKwd.convertedPrice).toBe(8.2);
      expect(resKwd.targetCurrency).toBe("KWD");
    });
  });
});
