import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/shared/db";
import {
  CARRIER_OPTIONS,
  BASE_CARD_PRICE,
  resolveCarrierInfo,
  generateTrackingNumber,
  formatNfcOrderDTO,
  createNfcCardOrder,
  getUserNfcOrders,
  updateNfcOrderStatusByAdmin,
} from "@/features/nfc-card/server/nfc-fulfillment.service";

describe("NFC Card Physical Fulfillment & Shipping Service", () => {
  const testEmail = `nfc_fulfill_${Date.now()}@anlinks.dev`;
  let testUserId = "";

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: testEmail,
        username: `fulfill_${Date.now()}`,
        role: "USER",
        profile: {
          create: {
            displayName: "عميل بطاقات NFC",
          },
        },
      },
    });
    testUserId = user.id;
  });

  afterAll(async () => {
    if (testUserId) {
      await prisma.nfcCardOrder.deleteMany({ where: { userId: testUserId } }).catch(() => {});
      await prisma.user.delete({ where: { id: testUserId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("verifies Saudi domestic carrier configurations and prices", () => {
    expect(BASE_CARD_PRICE).toBe(99.0);

    expect(CARRIER_OPTIONS.SMSA).toMatchObject({
      code: "SMSA",
      cost: 28,
      currency: "SAR",
      trackingBaseUrl: "",
    });

    expect(CARRIER_OPTIONS.ARAMEX).toMatchObject({
      code: "ARAMEX",
      cost: 32,
      currency: "SAR",
      trackingBaseUrl: "",
    });

    expect(CARRIER_OPTIONS.SPL).toMatchObject({
      code: "SPL",
      cost: 18,
      currency: "SAR",
      trackingBaseUrl: "",
    });
  });

  it("resolves carrier info gracefully and disables synthetic tracking number fabrication", () => {
    expect(resolveCarrierInfo("SMSA").code).toBe("SMSA");
    expect(resolveCarrierInfo("aramex").code).toBe("ARAMEX");
    expect(resolveCarrierInfo("spl").code).toBe("SPL");
    expect(resolveCarrierInfo("UNKNOWN_CARRIER").code).toBe("SMSA");

    expect(generateTrackingNumber("SMSA")).toBe("");
    expect(generateTrackingNumber("ARAMEX")).toBe("");
  });

  it("formats order DTO without fabricating external tracking URLs unless explicitly supplied", () => {
    const baseRow = {
      id: "ord_123",
      cardId: "card_456",
      recipientName: "فيصل العتيبي",
      phoneNumber: "+966500123456",
      country: "SA",
      city: "الرياض",
      district: "العليا",
      streetAddress: "طريق الملك فهد",
      postalCode: "12345",
      carrier: "SMSA",
      trackingNumber: "SMSA-98765432",
      status: "IN_TRANSIT",
      amountTotal: 127,
      shippingCost: 28,
      currency: "SAR",
      paidAt: new Date("2026-11-27T12:00:00Z"),
      shippedAt: new Date("2026-11-27T14:00:00Z"),
      deliveredAt: null,
      createdAt: new Date("2026-11-27T11:00:00Z"),
    };

    const bareDto = formatNfcOrderDTO(baseRow);
    expect(bareDto.id).toBe("ord_123");
    expect(bareDto.trackingUrl).toBeNull();
    expect(bareDto.carrierNameAr).toContain("سمسا");

    const explicitDto = formatNfcOrderDTO({
      ...baseRow,
      trackingUrl: "https://www.smsaexpress.com/track/SMSA-98765432",
    });
    expect(explicitDto.trackingUrl).toBe("https://www.smsaexpress.com/track/SMSA-98765432");
  });

  it("executes full order lifecycle: create, list, and admin status updates", async () => {
    // 1. Create order with Aramex
    const created = await createNfcCardOrder(testUserId, {
      recipientName: "محمد الشمري",
      phoneNumber: "+966555112233",
      city: "جدة",
      district: "الزهراء",
      streetAddress: "شارع حراء",
      postalCode: "23456",
      carrier: "ARAMEX",
    });

    expect(created.id).toBeDefined();
    expect(created.status).toBe("PAID_PENDING_PRINT");
    expect(created.shippingCost).toBe(32);
    expect(created.amountTotal).toBe(99 + 32);
    expect(created.currency).toBe("SAR");

    // 2. Query user orders
    const userOrders = await getUserNfcOrders(testUserId);
    expect(userOrders.length).toBeGreaterThanOrEqual(1);
    expect(userOrders.find((o) => o.id === created.id)).toBeDefined();

    // 3. Admin updates to PRINTED
    const printed = await updateNfcOrderStatusByAdmin(created.id, {
      status: "PRINTED",
    });
    expect(printed.status).toBe("PRINTED");

    // 4. Admin updates to IN_TRANSIT with explicit carrier tracking number (no synthetic URL fabrication)
    const inTransit = await updateNfcOrderStatusByAdmin(created.id, {
      status: "IN_TRANSIT",
      trackingNumber: "ARAMEX-87654321",
    });
    expect(inTransit.status).toBe("IN_TRANSIT");
    expect(inTransit.trackingNumber).toBe("ARAMEX-87654321");
    expect(inTransit.trackingUrl).toBeNull();
    expect(inTransit.shippedAt).toBeTruthy();

    // 5. Admin updates to DELIVERED
    const delivered = await updateNfcOrderStatusByAdmin(created.id, {
      status: "DELIVERED",
    });
    expect(delivered.status).toBe("DELIVERED");
    expect(delivered.deliveredAt).toBeTruthy();
  });
});
