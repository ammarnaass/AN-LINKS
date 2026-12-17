import { describe, it, expect, afterAll } from "vitest";
import { prisma } from "@/shared/db";
import {
  buildDefaultCardCode,
  getOrCreateUserNfcCard,
  updateUserNfcCard,
  resolveNfcScan,
  validateNfcRedirectUrl,
} from "@/features/nfc-card/server/nfc-card.service";
import { getNfcAppOrigin } from "@/features/nfc-card/server/nfc-scan.service";
import {
  formatNfcOrderDTO,
  listAdminNfcOrders,
  updateNfcOrderStatusByAdmin,
  cancelPendingNfcOrderByUser,
} from "@/features/nfc-card/server/nfc-fulfillment.service";
import { buildNfcDesignSnapshot } from "@/features/nfc-card/server/nfc-fulfillment.helper";
import { snapshotToCardDto } from "@/features/admin/utils/nfc-snapshot.mapper";
import { buildNfcCardVectorSvg } from "@/features/nfc-card/utils/nfc-canvas-export.utils";
import { buildVCardPayload } from "@/features/nfc-card/utils/vcard";
import { NfcCardConfigDTO } from "@/features/nfc-card/types/nfc.types";

describe("Phase 30: NFC Card & Barcode Studio Hardening", () => {
  const suffix = Date.now();
  const userIds: string[] = [];

  afterAll(async () => {
    for (const id of userIds) {
      await prisma.nfcCardOrder.deleteMany({ where: { userId: id } }).catch(() => {});
      await prisma.nfcCard.deleteMany({ where: { userId: id } }).catch(() => {});
      await prisma.user.delete({ where: { id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it("enforces strict redirect URL validation (blocks /\\, localhost, IPs, shorteners, oversized)", () => {
    expect(() => validateNfcRedirectUrl("/\\evil.com")).toThrow();
    expect(() => validateNfcRedirectUrl("http://localhost:3000/admin")).toThrow();
    expect(() => validateNfcRedirectUrl("http://127.0.0.1/secret")).toThrow();
    expect(() => validateNfcRedirectUrl("https://bit.ly/phish")).toThrow();
    expect(() => validateNfcRedirectUrl(`https://example.com/${"a".repeat(500)}`)).toThrow();
    expect(validateNfcRedirectUrl("/shop/vip")).toBe("/shop/vip");
    expect(validateNfcRedirectUrl("https://store.anlinks.dev/vip")).toBe("https://store.anlinks.dev/vip");
  });

  it("prevents cardCode P2002 collisions across non-ASCII usernames", async () => {
    expect(buildDefaultCardCode("عربي")).toBe("an-card");

    const u1 = await prisma.user.create({
      data: {
        email: `nfc_u1_${suffix}@anlinks.dev`,
        username: `ar_u1_${suffix}`.replace(/[a-z]/g, "س").slice(0, 20) + `_1_${suffix}`,
        role: "USER",
      },
    });
    const u2 = await prisma.user.create({
      data: {
        email: `nfc_u2_${suffix}@anlinks.dev`,
        username: `باسم_${suffix}`,
        role: "USER",
      },
    });
    userIds.push(u1.id, u2.id);

    const card1 = await getOrCreateUserNfcCard(u1.id);
    const card2 = await getOrCreateUserNfcCard(u2.id);
    expect(card1.cardCode).toBeTruthy();
    expect(card2.cardCode).toBeTruthy();
    expect(card1.cardCode).not.toBe(card2.cardCode);
  }, 20000);

  it("does not leak private login email in VCARD mode and skips scan count when countScan is false", async () => {
    const u = await prisma.user.create({
      data: {
        email: `private_login_${suffix}@anlinks.dev`,
        username: `noleak_${suffix}`,
        role: "USER",
        profile: {
          create: {
            displayName: "سعد التميمي",
            phone: "+966501112233",
          },
        },
      },
    });
    userIds.push(u.id);

    const card = await getOrCreateUserNfcCard(u.id);
    expect(card.vcardEmail).toBe("");

    await updateUserNfcCard(u.id, { targetMode: "VCARD" });

    // Bot / prefetch scan: should NOT increment tapCount or leak user.email
    const botRes = await resolveNfcScan(card.cardCode, "nfc", undefined, { countScan: false });
    expect(botRes.status).toBe("VCARD");
    if (botRes.status === "VCARD") {
      expect(botRes.vcf).not.toContain(`private_login_${suffix}@anlinks.dev`);
      expect(botRes.vcf).toContain("N:التميمي;سعد;;;");
    }

    const afterBot = await getOrCreateUserNfcCard(u.id);
    expect(afterBot.tapCount).toBe(0);

    // Explicit vcardEmail should be included on human scan
    await updateUserNfcCard(u.id, { vcardEmail: "public@brand.sa" });
    const humanRes = await resolveNfcScan(card.cardCode, "qr", "https://anlinks.dev", { countScan: true });
    expect(humanRes.status).toBe("VCARD");
    if (humanRes.status === "VCARD") {
      expect(humanRes.vcf).toContain("EMAIL;TYPE=INTERNET:public@brand.sa");
    }
    const afterHuman = await getOrCreateUserNfcCard(u.id);
    expect(afterHuman.qrScanCount).toBe(1);
  }, 20000);

  it("rejects malformed non-string types and invalid vCard email in updateUserNfcCard", async () => {
    const u = await prisma.user.create({
      data: {
        email: `nfc_val_${suffix}@anlinks.dev`,
        username: `nfcval_${suffix}`,
        role: "USER",
      },
    });
    userIds.push(u.id);
    await getOrCreateUserNfcCard(u.id);

    await expect(
      updateUserNfcCard(u.id, { cardTitle: 12345 as unknown as string })
    ).rejects.toThrow();
    await expect(
      updateUserNfcCard(u.id, { vcardEmail: "not-an-email" })
    ).rejects.toThrow();
  });

  it("enforces order state machine transitions, invalid status filter rejection, and explicit tracking URLs", async () => {
    const bareFormatted = formatNfcOrderDTO({
      id: "ord_x",
      cardId: null,
      recipientName: "خالد",
      phoneNumber: "0500",
      country: "AE",
      city: "دبي",
      carrier: "ARAMEX",
      trackingNumber: "TRK 123&x",
      status: "IN_TRANSIT",
      amountTotal: 131,
      shippingCost: 32,
      currency: "SAR",
      createdAt: new Date(),
    });
    expect(bareFormatted.trackingUrl).toBeNull();

    const explicitFormatted = formatNfcOrderDTO({
      id: "ord_y",
      cardId: null,
      recipientName: "خالد",
      phoneNumber: "0500",
      country: "AE",
      city: "دبي",
      carrier: "ARAMEX",
      trackingNumber: "TRK 123&x",
      trackingUrl: "https://carrier.example/track/TRK%20123%26x",
      status: "IN_TRANSIT",
      amountTotal: 131,
      shippingCost: 32,
      currency: "SAR",
      createdAt: new Date(),
    });
    expect(explicitFormatted.trackingUrl).toContain("TRK%20123%26x");

    await expect(listAdminNfcOrders("INVALID_STATUS")).rejects.toThrow(/غير صالحة/);

    const u = await prisma.user.create({
      data: {
        email: `ord_sm_${suffix}@anlinks.dev`,
        username: `ordsm_${suffix}`,
        role: "USER",
      },
    });
    userIds.push(u.id);

    const pendingOrder = await prisma.nfcCardOrder.create({
      data: {
        userId: u.id,
        recipientName: "خالد",
        phoneNumber: "0501234567",
        city: "الرياض",
        streetAddress: "طريق الملك فهد",
        status: "PENDING_PAYMENT",
      },
    });

    await expect(
      updateNfcOrderStatusByAdmin(pendingOrder.id, { status: "IN_TRANSIT" })
    ).rejects.toThrow(/لم يُؤكَّد دفعه/);

    const cancelled = await cancelPendingNfcOrderByUser(u.id, pendingOrder.id);
    expect(cancelled.status).toBe("CANCELLED");

    await expect(
      updateNfcOrderStatusByAdmin(pendingOrder.id, { status: "PRINTED" })
    ).rejects.toThrow(/ملغى/);
  }, 20000);

  it("builds pure vector SVGs at exact 300 DPI dimensions without foreignObject", async () => {
    const sampleCard: NfcCardConfigDTO = {
      id: "c1",
      cardCode: "an-ammar",
      nfcTapUrl: "https://anlinks.dev/nfc/an-ammar",
      qrScanUrl: "https://anlinks.dev/nfc/an-ammar?src=qr",
      username: "ammar",
      avatarUrl: null,
      isEnabled: true,
      cardTitle: "عمار",
      cardSubtitle: "مهندس برمجيات",
      material: "matte_black",
      orientation: "horizontal",
      accentColor: "#4edea3",
      customBgColor: "#111827",
      customTextColor: "#ffffff",
      cardShape: "rounded",
      cardPattern: "grid",
      showAvatar: true,
      showNfcIcon: true,
      showQrOnBack: true,
      showBarcodeOnBack: true,
      targetMode: "BIO_PAGE",
      customTargetUrl: "",
      vcardPhone: "",
      vcardEmail: "",
      vcardCompany: "",
      qrForeground: "#0f172a",
      qrBackground: "#ffffff",
      barcodeValue: "AN-AMMAR",
      tapCount: 0,
      qrScanCount: 0,
      lastTappedAt: null,
      qrSvgMarkup: "",
      qrPngDataUrl: "",
    };

    const trimHoriz = await buildNfcCardVectorSvg(sampleCard, "front", {
      includeBleed: false,
      includeCropMarks: false,
    });
    expect(trimHoriz).not.toContain("<foreignObject");
    expect(trimHoriz).toContain('width="1011" height="638"');

    const bleedHoriz = await buildNfcCardVectorSvg(sampleCard, "back", {
      includeBleed: true,
      includeCropMarks: false,
    });
    expect(bleedHoriz).toContain('width="1082" height="709"');
    expect(bleedHoriz).toContain("AN-AMMAR");

    const trimVert = await buildNfcCardVectorSvg({ ...sampleCard, orientation: "vertical" }, "front", {
      includeBleed: false,
      includeCropMarks: false,
    });
    expect(trimVert).toContain('width="638" height="1011"');
  });

  it("orders getNfcAppOrigin priority cleanly", () => {
    const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    const prevNextAuthUrl = process.env.NEXTAUTH_URL;
    const prevVercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    try {
      delete process.env.NEXT_PUBLIC_APP_URL;
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
      process.env.NEXTAUTH_URL = "http://localhost:3000";
      expect(getNfcAppOrigin()).toBe("https://anlinks.dev");
      expect(getNfcAppOrigin(undefined, "cards.mybrand.com")).toBe("https://cards.mybrand.com");
      process.env.VERCEL_PROJECT_PRODUCTION_URL = "an-links.vercel.app";
      expect(getNfcAppOrigin()).toBe("https://an-links.vercel.app");
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
      expect(getNfcAppOrigin("https://preview.anlinks.dev")).toBe("https://preview.anlinks.dev");
    } finally {
      process.env.NEXT_PUBLIC_APP_URL = prevAppUrl;
      process.env.NEXTAUTH_URL = prevNextAuthUrl;
      process.env.VERCEL_PROJECT_PRODUCTION_URL = prevVercelProd;
    }

    const vcf = buildVCardPayload({
      fullName: "فيصل السيف",
      profileUrl: "https://anlinks.dev/faisal",
    });
    expect(vcf).toContain("N:السيف;فيصل;;;");
    expect(vcf).toContain("FN:فيصل السيف");
  });

  it("persists extended designConfig cleanly across updateUserNfcCard, reload, and order snapshots", async () => {
    const email = `nfc-design-${suffix}@example.com`;
    const user = await prisma.user.create({
      data: {
        email,
        username: `nfcdesign${suffix}`.slice(0, 20),
        passwordHash: "hash",
      },
    });
    userIds.push(user.id);

    const updated = await updateUserNfcCard(user.id, {
      designConfig: {
        photoSource: "custom",
        customPhotoUrl: "/uploads/nfc-media-custom.webp",
        photoSize: "lg",
        photoShape: "circle",
        photoFit: "contain",
        frontBg: { mode: "gradient", color1: "#0f172a", color2: "#064e3b", angle: 135 },
        backBg: { mode: "solid", color1: "#ffffff", color2: "#ffffff", angle: 0 },
        backTextColor: "#0f172a",
        patternOpacity: 35,
        fontFamily: "tajawal",
        titleSize: "lg",
        showBrandLogo: false,
        qrSize: "lg",
        backPrompt: "امسح للتواصل",
      },
    });

    expect(updated.designConfig?.photoSize).toBe("lg");
    expect(updated.designConfig?.customPhotoUrl).toBe("/uploads/nfc-media-custom.webp");
    expect(updated.designConfig?.frontBg.mode).toBe("gradient");
    expect(updated.designConfig?.backPrompt).toBe("امسح للتواصل");

    const reloaded = await getOrCreateUserNfcCard(user.id);
    expect(reloaded.designConfig?.photoFit).toBe("contain");
    expect(reloaded.designConfig?.showBrandLogo).toBe(false);
    expect(reloaded.designConfig?.qrSize).toBe("lg");

    const snap = buildNfcDesignSnapshot(reloaded);
    expect(snap.designConfig?.customPhotoUrl).toBe("/uploads/nfc-media-custom.webp");
    const restoredDto = snapshotToCardDto(snap);
    expect(restoredDto.designConfig?.backBg.color1).toBe("#ffffff");
    expect(restoredDto.designConfig?.fontFamily).toBe("tajawal");
  }, 20000);
});
