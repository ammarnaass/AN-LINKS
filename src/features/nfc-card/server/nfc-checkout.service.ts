import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { roundMoney, toleranceForCurrency } from "@/shared/lib/money";
import { createLivePspCheckoutSession } from "@/features/payments/server";
import type { CreateNfcOrderInput } from "../types/nfc-orders.types";
import { getOrCreateUserNfcCard } from "./nfc-card.service";
import { getNfcProductConfigState } from "./nfc-product-config.service";
import { computeNfcOrderQuote, resolveProgrammedUrl } from "./nfc-pricing.service";
import {
  buildNfcDesignSnapshot,
  createNfcCardOrder,
  resolveCarrierInfo,
} from "./nfc-fulfillment.service";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

function asTrimmed(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

/** Validates NFC shipping payload, live product config, quote integrity, idempotency & initiates PSP/sandbox order. */
export async function submitNfcCardOrder(params: {
  userId: string;
  userEmail?: string | null;
  reqLocale: Locale;
  origin: string;
  body: Record<string, unknown>;
  t: ReturnType<typeof getCommerceExtraApiCopy>;
}) {
  const { userId, userEmail, reqLocale, origin, body, t } = params;
  const recipientName = asTrimmed(body.recipientName);
  const phoneNumber = asTrimmed(body.phoneNumber);
  const city = asTrimmed(body.city);
  const streetAddress = asTrimmed(body.streetAddress);
  const district = asTrimmed(body.district);
  const postalCode = asTrimmed(body.postalCode);
  const orderNotes = asTrimmed(body.orderNotes).slice(0, 400);
  const couponCode = asTrimmed(body.couponCode).toUpperCase();
  const idempotencyKey = asTrimmed(body.idempotencyKey).slice(0, 120) || null;

  if (!recipientName) return { status: 400, payload: { success: false, error: t.nfcRecipientReq } };
  if (!phoneNumber) return { status: 400, payload: { success: false, error: t.nfcPhoneReq } };
  if (!city) return { status: 400, payload: { success: false, error: t.nfcCityReq } };
  if (!streetAddress) return { status: 400, payload: { success: false, error: t.nfcAddressReq } };

  const { config: productConfig, configVersion } = await getNfcProductConfigState({ strictDb: true });
  if (!productConfig.isOrderingEnabled) {
    return { status: 403, payload: { success: false, code: "ORDERING_DISABLED", error: "Physical NFC ordering is currently paused" } };
  }

  const rawCountry = asTrimmed(body.country).toUpperCase();
  const countryCfg = rawCountry
    ? productConfig.countries.find((c) => c.code === rawCountry)
    : productConfig.countries.find((c) => c.isEnabled);
  if (!countryCfg || !countryCfg.isEnabled) {
    return { status: 409, payload: { success: false, code: "COUNTRY_DISABLED", error: "Selected shipping country is unavailable" } };
  }
  const country = countryCfg.code;

  const rawCarrier = asTrimmed(body.carrier).toUpperCase();
  const carrierCfg = rawCarrier
    ? productConfig.carriers.find((c) => c.code === rawCarrier)
    : productConfig.carriers.find((c) => c.isEnabled);
  if (!carrierCfg || !carrierCfg.isEnabled) {
    return { status: 409, payload: { success: false, code: "CARRIER_DISABLED", error: "Selected shipping carrier is unavailable" } };
  }

  if (body.quantity !== undefined) {
    const q = Number(body.quantity);
    if (!Number.isInteger(q) || q < productConfig.minQuantity || q > productConfig.maxQuantity) {
      return {
        status: 400,
        payload: { success: false, error: `Quantity must be between ${productConfig.minQuantity} and ${productConfig.maxQuantity}` },
      };
    }
  }

  if (idempotencyKey) {
    const existing = await prisma.nfcCardOrder.findFirst({ where: { userId, idempotencyKey } });
    if (existing) return { status: 200, payload: { success: true, deduplicated: true, order: existing } };
  }

  if (typeof body.cardId === "string" && body.cardId.trim()) {
    const ownedCard = await prisma.nfcCard.findFirst({ where: { id: body.cardId.trim(), userId }, select: { id: true } });
    if (!ownedCard) return { status: 403, payload: { success: false, error: t.nfcForbiddenCard } };
  }

  const cardDto = await getOrCreateUserNfcCard(userId);
  const matCfg = productConfig.materials.find((m) => m.key === cardDto.material);
  if (!matCfg || !matCfg.isEnabled) {
    return { status: 409, payload: { success: false, code: "MATERIAL_DISABLED", error: "Selected card material is currently unavailable" } };
  }
  if (!productConfig.allowedShapes.includes(cardDto.cardShape)) {
    return { status: 409, payload: { success: false, code: "SHAPE_DISABLED", error: "Selected card shape is currently unavailable" } };
  }
  if (!productConfig.allowedOrientations.includes(cardDto.orientation)) {
    return { status: 409, payload: { success: false, code: "ORIENTATION_DISABLED", error: "Selected card orientation is currently unavailable" } };
  }

  const designSnapshot = buildNfcDesignSnapshot(cardDto);
  const programmedUrl = resolveProgrammedUrl(cardDto);
  const carrierInfo = resolveCarrierInfo(carrierCfg.code);
  const catalog = await getActiveCurrencyCatalog();
  const requestedCurrency = asTrimmed(body.currency).toUpperCase();

  const quote = await computeNfcOrderQuote({
    material: cardDto.material,
    quantity: body.quantity,
    country,
    carrier: carrierCfg.code,
    couponCode: couponCode || undefined,
    requestedCurrency: requestedCurrency || undefined,
    userId,
    locale: reqLocale,
    catalog,
    productConfig,
    configVersion,
  });

  if (couponCode && quote.couponError) {
    return { status: 400, payload: { success: false, error: quote.couponError } };
  }

  if (typeof body.expectedConfigVersion === "string" && body.expectedConfigVersion !== configVersion) {
    return { status: 409, payload: { success: false, code: "CONFIG_CHANGED", error: "Product pricing or options changed; please review.", quote } };
  }
  if (typeof body.expectedMaterial === "string" && body.expectedMaterial !== cardDto.material) {
    return { status: 409, payload: { success: false, error: "Card material changed before submit; please review updated quote." } };
  }
  if (typeof body.expectedTotalAmount === "number" && Number.isFinite(body.expectedTotalAmount)) {
    const tol = toleranceForCurrency(quote.currency);
    if (Math.abs(body.expectedTotalAmount - quote.totalAmount) > tol) {
      return { status: 409, payload: { success: false, error: "Order quote changed; please confirm the updated total.", quote } };
    }
  }

  const presentmentCurrency = quote.currency;
  const liveGateway =
    (await prisma.paymentGateway.findFirst({
      where: { isEnabled: true, isTestMode: false, supportedCurrencies: { has: presentmentCurrency } },
      orderBy: { sortOrder: "asc" },
    })) ||
    (presentmentCurrency !== catalog.baseCurrency
      ? await prisma.paymentGateway.findFirst({
          where: { isEnabled: true, isTestMode: false, supportedCurrencies: { has: catalog.baseCurrency } },
          orderBy: { sortOrder: "asc" },
        })
      : null);

  if (liveGateway) {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    await prisma.nfcCardOrder.updateMany({
      where: { userId, status: "PENDING_PAYMENT", createdAt: { lt: thirtyMinutesAgo } },
      data: { status: "CANCELLED" },
    }).catch(() => {});

    const refCurr = productConfig.referenceCurrency || "SAR";
    const gwSupported = liveGateway.supportedCurrencies || [];
    const settlementCurrency =
      gwSupported.length === 0 || gwSupported.includes(presentmentCurrency)
        ? presentmentCurrency
        : catalog.baseCurrency;

    const unitConverted = roundMoney(convertWithCatalog(quote.unitPriceSar, refCurr, settlementCurrency, catalog), settlementCurrency);
    const subtotalConverted = roundMoney(unitConverted * quote.quantity, settlementCurrency);
    const pct = quote.appliedDiscountSource === "coupon" ? quote.couponDiscountPercent : quote.appliedDiscountSource === "bulk" ? quote.bulkDiscountPercent : 0;
    const discountConverted = roundMoney((subtotalConverted * pct) / 100, settlementCurrency);
    const shippingConverted = roundMoney(convertWithCatalog(quote.shippingSar, refCurr, settlementCurrency, catalog), settlementCurrency);
    const settlementTotal = roundMoney(Math.max(0, subtotalConverted - discountConverted + shippingConverted), settlementCurrency);
    const baseAmountSnapshot = roundMoney(convertWithCatalog(quote.totalSar, refCurr, catalog.baseCurrency, catalog), catalog.baseCurrency);
    const fxRateApplied = catalog.numericRateMap[settlementCurrency] || 1.0;

    const clientTxId = `nfc_${crypto.randomUUID()}`;
    const order = await prisma.nfcCardOrder.create({
      data: {
        userId, cardId: cardDto.id, designSnapshot: designSnapshot as unknown as Prisma.InputJsonValue,
        programmedUrl, clientReferenceId: clientTxId, idempotencyKey, isSandbox: false,
        recipientName: recipientName.slice(0, 100), phoneNumber: phoneNumber.slice(0, 30), country,
        city: city.slice(0, 60), district: district ? district.slice(0, 60) : null,
        streetAddress: streetAddress.slice(0, 200), postalCode: postalCode ? postalCode.slice(0, 20) : null,
        orderNotes: orderNotes || null, carrier: carrierCfg.code, status: "PENDING_PAYMENT", paymentTxId: clientTxId,
        quantity: quote.quantity, unitPrice: unitConverted, discountAmount: discountConverted, couponCode: quote.couponCode,
        amountTotal: settlementTotal, shippingCost: shippingConverted, currency: settlementCurrency,
        presentmentCurrency, presentmentAmount: quote.totalAmount, settlementCurrency, settlementAmount: settlementTotal,
        baseCurrency: catalog.baseCurrency, baseAmount: baseAmountSnapshot, fxRateApplied, gatewayCode: liveGateway.code,
      },
    });
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || origin || "").replace(/\/$/, "");
    const psp = await createLivePspCheckoutSession({
      gatewayCode: liveGateway.code, referenceId: clientTxId, amount: settlementTotal, currency: settlementCurrency,
      title: reqLocale === "ar" ? `بطاقة NFC الذكية ×${quote.quantity} (${carrierInfo.nameAr})` : `Smart NFC Card ×${quote.quantity} (${carrierCfg.code})`,
      buyerEmail: userEmail || "nfc@anlinks.dev", buyerName: recipientName.slice(0, 100),
      successUrl: `${baseUrl}/dashboard/nfc-card?order_paid=${order.id}`, cancelUrl: `${baseUrl}/dashboard/nfc-card?order_cancelled=1`,
      callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(liveGateway.code)}`,
      metadata: { nfcOrderId: order.id, referenceId: clientTxId, userId },
      publishableKey: liveGateway.publishableKey, secretKeyEncrypted: liveGateway.secretKeyEncrypted,
    });
    if (!psp.ok || !psp.checkoutUrl) {
      await prisma.nfcCardOrder.update({ where: { id: order.id }, data: { status: "CANCELLED" } }).catch(() => {});
      return { status: 402, payload: { success: false, error: psp.error || t.nfcLivePspReq } };
    }
    if (psp.providerTxId && psp.providerTxId !== clientTxId) {
      await prisma.nfcCardOrder.update({ where: { id: order.id }, data: { paymentTxId: psp.providerTxId } });
    }
    return { status: 201, payload: { success: true, pending: true, checkoutUrl: psp.checkoutUrl, order } };
  }

  const isProdEnv = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  if (isProdEnv && (process.env.VERCEL_ENV === "production" || process.env.ALLOW_NFC_SANDBOX_CHECKOUT !== "true")) {
    return { status: 402, payload: { success: false, error: t.nfcLiveGatewayReq } };
  }

  const order = await createNfcCardOrder(
    userId,
    {
      cardId: cardDto.id, recipientName, phoneNumber, country, city, district: district || undefined,
      streetAddress, postalCode: postalCode || undefined, carrier: carrierCfg.code as CreateNfcOrderInput["carrier"],
      quantity: quote.quantity, couponCode: quote.couponCode || undefined, orderNotes: orderNotes || undefined,
      currency: quote.currency, idempotencyKey: idempotencyKey || undefined,
    },
    { cardDto, quote }
  );
  return { status: 201, payload: { success: true, order } };
}
