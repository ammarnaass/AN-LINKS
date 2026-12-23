import { describe, expect, it } from "vitest";
import {
  clampOrderQuantity,
  getBulkDiscountPercent,
  getRegionShippingMultiplier,
  MATERIAL_SURCHARGE_SAR,
  resolveProgrammedUrl,
} from "@/features/nfc-card/server/nfc-pricing.service";
import { formatNfcOrderDTO } from "@/features/nfc-card/server/nfc-fulfillment.helper";
import { buildNfcNdefExportPayload } from "@/features/nfc-card/utils/nfc-ndef-export.utils";

describe("Luxury Physical NFC Card Ordering Helpers", () => {
  it("applies transparent material surcharges and bulk discount tiers", () => {
    expect(MATERIAL_SURCHARGE_SAR.matte_black).toBe(0);
    expect(MATERIAL_SURCHARGE_SAR.metallic_gold).toBeGreaterThan(0);
    expect(getBulkDiscountPercent(1)).toBe(0);
    expect(getBulkDiscountPercent(4)).toBe(0);
    expect(getBulkDiscountPercent(5)).toBe(10);
    expect(getBulkDiscountPercent(10)).toBe(20);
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
    expect(getRegionShippingMultiplier("AE")).toBeGreaterThan(1);
    expect(getRegionShippingMultiplier("KW")).toBeGreaterThan(1);
  });

  it("resolves programmedUrl safely for DIRECT_URL and defaults to nfcTapUrl", () => {
    expect(
      resolveProgrammedUrl({
        targetMode: "DIRECT_URL",
        customTargetUrl: "https://example.com/custom",
        nfcTapUrl: "https://anlinks.dev/nfc/an-1",
      })
    ).toBe("https://example.com/custom");

    expect(
      resolveProgrammedUrl({
        targetMode: "BIO_PAGE",
        customTargetUrl: "https://example.com/custom",
        nfcTapUrl: "https://anlinks.dev/nfc/an-1",
      })
    ).toBe("https://anlinks.dev/nfc/an-1");
  });

  it("builds real carrier tracking URLs for SMSA, ARAMEX, and SPL", () => {
    const baseRow = {
      id: "ord_1",
      cardId: "card_1",
      recipientName: "Ammar",
      phoneNumber: "+966500000000",
      country: "SA",
      city: "Riyadh",
      trackingNumber: "TRK12345",
      status: "IN_TRANSIT",
      amountTotal: 127,
      shippingCost: 28,
      currency: "SAR",
      createdAt: new Date("2026-12-23T00:00:00Z"),
    };

    expect(formatNfcOrderDTO({ ...baseRow, carrier: "SMSA" }).trackingUrl).toBe(
      "https://www.smsaexpress.com/trackingdetails?tracknumbers=TRK12345"
    );
    expect(formatNfcOrderDTO({ ...baseRow, carrier: "ARAMEX" }).trackingUrl).toBe(
      "https://www.aramex.com/track/results?ShipmentNumber=TRK12345"
    );
    expect(formatNfcOrderDTO({ ...baseRow, carrier: "SPL" }).trackingUrl).toBe(
      "https://splonline.com.sa/en/tracking/?track=TRK12345"
    );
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
        material: "metallic_gold",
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
    expect(payload.material).toBe("metallic_gold");
    expect(payload.programmedUrl).toBe("https://anlinks.dev/nfc/an-tariq");
    expect(payload.orderNotes).toBe("Engrave edge");
  });
});
