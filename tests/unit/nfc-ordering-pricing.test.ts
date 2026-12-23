import { describe, expect, it } from "vitest";
import {
  clampOrderQuantity,
  getBulkDiscountPercent,
  getRegionShippingMultiplier,
  MATERIAL_SURCHARGE_SAR,
  resolveProgrammedUrl,
} from "@/features/nfc-card/server/nfc-pricing.service";
import {
  formatNfcOrderDTO,
  VALID_NFC_ORDER_STATUSES,
} from "@/features/nfc-card/server/nfc-fulfillment.helper";
import { buildNfcNdefExportPayload } from "@/features/nfc-card/utils/nfc-ndef-export.utils";
import {
  computeNfcConfigVersion,
  DEFAULT_NFC_PRODUCT_CONFIG,
  resolveNfcProductConfig,
  validateNfcProductConfigInput,
} from "@/shared/utils/nfc-product-config.schema";

describe("Luxury Physical NFC Card Ordering Helpers", () => {
  it("aligns material surcharges with canonical NfcCardMaterial keys and bulk discount tiers", () => {
    expect(MATERIAL_SURCHARGE_SAR.matte_black).toBe(0);
    expect(MATERIAL_SURCHARGE_SAR.royal_gold).toBe(60);
    expect(MATERIAL_SURCHARGE_SAR.brushed_metal).toBe(35);
    expect(MATERIAL_SURCHARGE_SAR.emerald_glass).toBe(45);
    expect(MATERIAL_SURCHARGE_SAR.pearl_minimal).toBe(15);
    expect(MATERIAL_SURCHARGE_SAR.custom).toBe(25);
    expect(getBulkDiscountPercent(1)).toBe(0);
    expect(getBulkDiscountPercent(4)).toBe(0);
    expect(getBulkDiscountPercent(5)).toBe(10);
    expect(getBulkDiscountPercent(10)).toBe(20);
  });

  it("includes REFUND_PENDING in VALID_NFC_ORDER_STATUSES", () => {
    expect(VALID_NFC_ORDER_STATUSES.has("REFUND_PENDING")).toBe(true);
  });

  it("clamps quantities safely between 1 and 50", () => {
    expect(clampOrderQuantity(0)).toBe(1);
    expect(clampOrderQuantity(-3)).toBe(1);
    expect(clampOrderQuantity(999)).toBe(50);
    expect(clampOrderQuantity("7")).toBe(7);
    expect(clampOrderQuantity("abc")).toBe(1);
  });

  it("differentiates domestic SA shipping from GCC international rates", () => {
    expect(getRegionShippingMultiplier("SA")).toBe(1);
    expect(getRegionShippingMultiplier("AE")).toBe(1.65);
    expect(getRegionShippingMultiplier("KW")).toBe(1.65);
  });

  it("resolves programmedUrl safely for absolute/relative DIRECT_URL and defaults to nfcTapUrl", () => {
    expect(
      resolveProgrammedUrl({
        targetMode: "DIRECT_URL",
        customTargetUrl: "https://example.com/custom",
        nfcTapUrl: "https://anlinks.dev/nfc/an-1",
      })
    ).toBe("https://example.com/custom");

    expect(
      resolveProgrammedUrl({
        targetMode: "DIRECT_URL",
        customTargetUrl: "/bio-page",
        nfcTapUrl: "https://anlinks.dev/nfc/an-1",
      })
    ).toBe("https://anlinks.dev/bio-page");

    expect(
      resolveProgrammedUrl({
        targetMode: "BIO_PAGE",
        customTargetUrl: "https://example.com/custom",
        nfcTapUrl: "https://anlinks.dev/nfc/an-1",
      })
    ).toBe("https://anlinks.dev/nfc/an-1");
  });

  it("preserves explicit trackingUrl and never fabricates carrier URLs from bare trackingNumber", () => {
    const baseRow = {
      id: "ord_1",
      cardId: "card_1",
      recipientName: "Ammar",
      phoneNumber: "+966500000000",
      country: "SA",
      city: "Riyadh",
      carrier: "SMSA",
      trackingNumber: "TRK12345",
      status: "IN_TRANSIT",
      amountTotal: 127,
      shippingCost: 28,
      currency: "SAR",
      createdAt: new Date("2026-12-23T00:00:00Z"),
    };

    expect(formatNfcOrderDTO(baseRow).trackingUrl).toBeNull();
    expect(
      formatNfcOrderDTO({ ...baseRow, trackingUrl: "https://carrier.example/track/TRK12345" }).trackingUrl
    ).toBe("https://carrier.example/track/TRK12345");
  });

  it("builds deterministic NDEF export payload from the locked order snapshot", () => {
    const dto = formatNfcOrderDTO({
      id: "ord_2",
      cardId: "card_2",
      recipientName: "Tariq",
      phoneNumber: "+966511111111",
      country: "AE",
      city: "Dubai",
      carrier: "ARAMEX",
      status: "PAID_PENDING_PRINT",
      amountTotal: 500,
      shippingCost: 52.8,
      quantity: 5,
      orderNotes: "Engrave edge",
      programmedUrl: "https://anlinks.dev/nfc/an-tariq",
      currency: "SAR",
      designSnapshot: {
        cardCode: "an-tariq",
        nfcTapUrl: "https://anlinks.dev/nfc/an-tariq",
        qrScanUrl: "https://anlinks.dev/nfc/an-tariq?src=qr",
        username: "tariq",
        avatarUrl: null,
        cardTitle: "Tariq",
        cardSubtitle: "Founder",
        material: "royal_gold",
        orientation: "horizontal",
        accentColor: "#4edea3",
        customBgColor: "#111827",
        customTextColor: "#ffffff",
        cardShape: "rounded",
        cardPattern: "glow",
        showAvatar: true,
        showNfcIcon: true,
        showQrOnBack: true,
        showBarcodeOnBack: false,
        qrForeground: "#0f172a",
        qrBackground: "#ffffff",
        barcodeValue: "AN-TARIQ-1",
      },
      createdAt: new Date("2026-12-23T00:00:00Z"),
    });

    const payload = buildNfcNdefExportPayload(dto);
    expect(payload.quantity).toBe(5);
    expect(payload.material).toBe("royal_gold");
    expect(payload.programmedUrl).toBe("https://anlinks.dev/nfc/an-tariq");
    expect(payload.orderNotes).toBe("Engrave edge");
  });

  it("validates NFC product config rules, rejects invalid inputs without throwing, and computes deterministic configVersion", () => {
    const valid = validateNfcProductConfigInput(DEFAULT_NFC_PRODUCT_CONFIG);
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(computeNfcConfigVersion(valid.config)).toBe(computeNfcConfigVersion(DEFAULT_NFC_PRODUCT_CONFIG));
    }

    const noMaterials = {
      ...DEFAULT_NFC_PRODUCT_CONFIG,
      materials: DEFAULT_NFC_PRODUCT_CONFIG.materials.map((m) => ({ ...m, isEnabled: false })),
    };
    expect(validateNfcProductConfigInput(noMaterials).valid).toBe(false);

    const nonMonotonicTiers = {
      ...DEFAULT_NFC_PRODUCT_CONFIG,
      bulkTiers: [
        { minQuantity: 5, discountPercent: 15 },
        { minQuantity: 10, discountPercent: 10 },
      ],
    };
    expect(validateNfcProductConfigInput(nonMonotonicTiers).valid).toBe(false);

    const unsafeUrl = {
      ...DEFAULT_NFC_PRODUCT_CONFIG,
      carriers: DEFAULT_NFC_PRODUCT_CONFIG.carriers.map((c) =>
        c.code === "SMSA" ? { ...c, trackingBaseUrl: "http://localhost:3000/track" } : c
      ),
    };
    expect(validateNfcProductConfigInput(unsafeUrl).valid).toBe(false);

    const custom = resolveNfcProductConfig({
      ...DEFAULT_NFC_PRODUCT_CONFIG,
      minQuantity: 2,
      maxQuantity: 20,
      bulkTiers: [{ minQuantity: 4, discountPercent: 12 }],
      countries: DEFAULT_NFC_PRODUCT_CONFIG.countries.map((c) =>
        c.code === "SA" ? { ...c, shippingMultiplier: 0 } : c
      ),
    });
    expect(clampOrderQuantity(1, custom)).toBe(2);
    expect(clampOrderQuantity(99, custom)).toBe(20);
    expect(getBulkDiscountPercent(4, custom)).toBe(12);
    expect(getRegionShippingMultiplier("SA", custom)).toBe(0);
  });
});
