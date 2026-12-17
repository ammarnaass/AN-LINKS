import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { roundMoney } from "@/shared/lib/money";
import { createLivePspCheckoutSession } from "@/features/payments/server";
import type { CreateNfcOrderInput } from "../types/nfc-orders.types";
import { getOrCreateUserNfcCard } from "./nfc-card.service";
import {
  BASE_CARD_PRICE,
  buildNfcDesignSnapshot,
  createNfcCardOrder,
  resolveCarrierInfo,
  resolveCountryCode,
} from "./nfc-fulfillment.service";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

function asTrimmedString(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

/** Validates NFC shipping payload and creates a live PSP checkout or sandbox order. */
export async function submitNfcCardOrder(params: {
  userId: string;
  userEmail?: string | null;
  reqLocale: Locale;
  origin: string;
  body: Record<string, unknown>;
  t: ReturnType<typeof getCommerceExtraApiCopy>;
}) {
  const { userId, userEmail, reqLocale, origin, body, t } = params;
  const recipientName = asTrimmedString(body.recipientName);
  const phoneNumber = asTrimmedString(body.phoneNumber);
  const city = asTrimmedString(body.city);
  const streetAddress = asTrimmedString(body.streetAddress);
  const district = asTrimmedString(body.district);
  const postalCode = asTrimmedString(body.postalCode);
  const country = resolveCountryCode(typeof body.country === "string" ? body.country : undefined);

  if (!recipientName) return { status: 400, payload: { success: false, error: t.nfcRecipientReq } };
  if (!phoneNumber) return { status: 400, payload: { success: false, error: t.nfcPhoneReq } };
  if (!city) return { status: 400, payload: { success: false, error: t.nfcCityReq } };
  if (!streetAddress) return { status: 400, payload: { success: false, error: t.nfcAddressReq } };

  if (typeof body.cardId === "string" && body.cardId.trim()) {
    const ownedCard = await prisma.nfcCard.findFirst({
      where: { id: body.cardId.trim(), userId },
      select: { id: true },
    });
    if (!ownedCard) return { status: 403, payload: { success: false, error: t.nfcForbiddenCard } };
  }

  const cardDto = await getOrCreateUserNfcCard(userId);
  const designSnapshot = buildNfcDesignSnapshot(cardDto);
  const carrierInfo = resolveCarrierInfo(typeof body.carrier === "string" ? body.carrier : undefined);
  const sarTotalAmount = BASE_CARD_PRICE + carrierInfo.cost;

  const catalog = await getActiveCurrencyCatalog();
  const requestedCurrency = asTrimmedString(body.currency).toUpperCase();
  const presentmentCurrency =
    requestedCurrency && catalog.rateMap[requestedCurrency]
      ? requestedCurrency
      : catalog.baseCurrency;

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
      : null) ||
    (await prisma.paymentGateway.findFirst({
      where: { isEnabled: true, isTestMode: false },
      orderBy: { sortOrder: "asc" },
    }));

  if (liveGateway) {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    await prisma.nfcCardOrder.updateMany({
      where: { userId, status: "PENDING_PAYMENT", createdAt: { lt: thirtyMinutesAgo } },
      data: { status: "CANCELLED" },
    }).catch(() => {});

    const gwSupported = liveGateway.supportedCurrencies || [];
    const settlementCurrency =
      gwSupported.length === 0 || gwSupported.includes(presentmentCurrency)
        ? presentmentCurrency
        : gwSupported.includes(catalog.baseCurrency)
          ? catalog.baseCurrency
          : gwSupported[0] || catalog.baseCurrency;

    const cardConverted = convertWithCatalog(BASE_CARD_PRICE, "SAR", settlementCurrency, catalog);
    const shippingConverted = convertWithCatalog(carrierInfo.cost, "SAR", settlementCurrency, catalog);
    const settlementTotal = roundMoney(cardConverted + shippingConverted, settlementCurrency);
    const presentmentAmount = convertWithCatalog(sarTotalAmount, "SAR", presentmentCurrency, catalog);
    const baseAmountSnapshot = convertWithCatalog(sarTotalAmount, "SAR", catalog.baseCurrency, catalog);
    const fxRateApplied = catalog.numericRateMap[settlementCurrency] || 1.0;

    const clientTxId = `nfc_${crypto.randomUUID()}`;
    const order = await prisma.nfcCardOrder.create({
      data: {
        userId, cardId: cardDto.id, designSnapshot: designSnapshot as unknown as Prisma.InputJsonValue,
        isSandbox: false, recipientName: recipientName.slice(0, 100), phoneNumber: phoneNumber.slice(0, 30),
        country, city: city.slice(0, 60), district: district ? district.slice(0, 60) : null,
        streetAddress: streetAddress.slice(0, 200), postalCode: postalCode ? postalCode.slice(0, 20) : null,
        carrier: carrierInfo.code, status: "PENDING_PAYMENT", paymentTxId: clientTxId,
        amountTotal: settlementTotal, shippingCost: shippingConverted, currency: settlementCurrency,
        presentmentCurrency, presentmentAmount,
        settlementCurrency, settlementAmount: settlementTotal,
        baseCurrency: catalog.baseCurrency, baseAmount: baseAmountSnapshot, fxRateApplied,
        gatewayCode: liveGateway.code,
      },
    });
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || origin || "").replace(/\/$/, "");
    const psp = await createLivePspCheckoutSession({
      gatewayCode: liveGateway.code, referenceId: clientTxId, amount: settlementTotal, currency: settlementCurrency,
      title: reqLocale === "ar" ? `بطاقة NFC الذكية (${carrierInfo.nameAr})` : `Smart NFC Card (${carrierInfo.code})`,
      buyerEmail: userEmail || "nfc@anlinks.dev", buyerName: recipientName.slice(0, 100),
      successUrl: `${baseUrl}/dashboard/nfc-card?order_paid=${order.id}`,
      cancelUrl: `${baseUrl}/dashboard/nfc-card?order_cancelled=1`,
      callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(liveGateway.code)}`,
      metadata: { nfcOrderId: order.id, referenceId: clientTxId, userId },
      publishableKey: liveGateway.publishableKey, secretKeyEncrypted: liveGateway.secretKeyEncrypted,
    });
    if (!psp.ok || !psp.checkoutUrl) {
      await prisma.nfcCardOrder.delete({ where: { id: order.id } }).catch(() => {});
      return { status: 402, payload: { success: false, error: psp.error || t.nfcLivePspReq } };
    }
    if (psp.providerTxId && psp.providerTxId !== clientTxId) {
      await prisma.nfcCardOrder.update({ where: { id: order.id }, data: { paymentTxId: psp.providerTxId } });
    }
    return { status: 201, payload: { success: true, pending: true, checkoutUrl: psp.checkoutUrl, order } };
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_NFC_SANDBOX_CHECKOUT !== "true") {
    return { status: 402, payload: { success: false, error: t.nfcLiveGatewayReq } };
  }

  const order = await createNfcCardOrder(userId, {
    cardId: cardDto.id, recipientName, phoneNumber, country, city,
    district: district || undefined, streetAddress, postalCode: postalCode || undefined,
    carrier: carrierInfo.code as CreateNfcOrderInput["carrier"],
  });
  return { status: 201, payload: { success: true, order } };
}
