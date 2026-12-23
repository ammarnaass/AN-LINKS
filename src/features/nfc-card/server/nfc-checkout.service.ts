import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { roundMoney } from "@/shared/lib/money";
import { createLivePspCheckoutSession } from "@/features/payments/server";
import type { CreateNfcOrderInput } from "../types/nfc-orders.types";
import { getOrCreateUserNfcCard } from "./nfc-card.service";
import { computeNfcOrderQuote, resolveProgrammedUrl } from "./nfc-pricing.service";
import {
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
  const orderNotes = asTrimmedString(body.orderNotes).slice(0, 400);
  const couponCode = asTrimmedString(body.couponCode).toUpperCase();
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
  const programmedUrl = resolveProgrammedUrl(cardDto);
  const carrierInfo = resolveCarrierInfo(typeof body.carrier === "string" ? body.carrier : undefined);

  const catalog = await getActiveCurrencyCatalog();
  const requestedCurrency = asTrimmedString(body.currency).toUpperCase();
  const quote = await computeNfcOrderQuote({
    material: cardDto.material,
    quantity: body.quantity,
    country,
    carrier: carrierInfo.code,
    couponCode: couponCode || undefined,
    requestedCurrency: requestedCurrency || undefined,
  });

  if (couponCode && quote.couponError) {
    return { status: 400, payload: { success: false, error: quote.couponError } };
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

    const unitConverted = convertWithCatalog(quote.unitPriceSar, "SAR", settlementCurrency, catalog);
    const discountConverted = convertWithCatalog(quote.discountSar, "SAR", settlementCurrency, catalog);
    const shippingConverted = convertWithCatalog(quote.shippingSar, "SAR", settlementCurrency, catalog);
    const settlementTotal = roundMoney(quote.totalSar > 0 ? convertWithCatalog(quote.totalSar, "SAR", settlementCurrency, catalog) : 0, settlementCurrency);
    const baseAmountSnapshot = convertWithCatalog(quote.totalSar, "SAR", catalog.baseCurrency, catalog);
    const fxRateApplied = catalog.numericRateMap[settlementCurrency] || 1.0;

    const clientTxId = `nfc_${crypto.randomUUID()}`;
    const order = await prisma.nfcCardOrder.create({
      data: {
        userId,
        cardId: cardDto.id,
        designSnapshot: designSnapshot as unknown as Prisma.InputJsonValue,
        programmedUrl,
        isSandbox: false,
        recipientName: recipientName.slice(0, 100),
        phoneNumber: phoneNumber.slice(0, 30),
        country,
        city: city.slice(0, 60),
        district: district ? district.slice(0, 60) : null,
        streetAddress: streetAddress.slice(0, 200),
        postalCode: postalCode ? postalCode.slice(0, 20) : null,
        orderNotes: orderNotes || null,
        carrier: carrierInfo.code,
        status: "PENDING_PAYMENT",
        paymentTxId: clientTxId,
        quantity: quote.quantity,
        unitPrice: unitConverted,
        discountAmount: discountConverted,
        couponCode: quote.couponCode,
        amountTotal: settlementTotal,
        shippingCost: shippingConverted,
        currency: settlementCurrency,
        presentmentCurrency,
        presentmentAmount: quote.totalAmount,
        settlementCurrency,
        settlementAmount: settlementTotal,
        baseCurrency: catalog.baseCurrency,
        baseAmount: baseAmountSnapshot,
        fxRateApplied,
        gatewayCode: liveGateway.code,
      },
    });
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || origin || "").replace(/\/$/, "");
    const psp = await createLivePspCheckoutSession({
      gatewayCode: liveGateway.code,
      referenceId: clientTxId,
      amount: settlementTotal,
      currency: settlementCurrency,
      title:
        reqLocale === "ar"
          ? `بطاقة NFC الذكية ×${quote.quantity} (${carrierInfo.nameAr})`
          : `Smart NFC Card ×${quote.quantity} (${carrierInfo.code})`,
      buyerEmail: userEmail || "nfc@anlinks.dev",
      buyerName: recipientName.slice(0, 100),
      successUrl: `${baseUrl}/dashboard/nfc-card?order_paid=${order.id}`,
      cancelUrl: `${baseUrl}/dashboard/nfc-card?order_cancelled=1`,
      callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(liveGateway.code)}`,
      metadata: { nfcOrderId: order.id, referenceId: clientTxId, userId },
      publishableKey: liveGateway.publishableKey,
      secretKeyEncrypted: liveGateway.secretKeyEncrypted,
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
    cardId: cardDto.id,
    recipientName,
    phoneNumber,
    country,
    city,
    district: district || undefined,
    streetAddress,
    postalCode: postalCode || undefined,
    carrier: carrierInfo.code as CreateNfcOrderInput["carrier"],
    quantity: quote.quantity,
    couponCode: quote.couponCode || undefined,
    orderNotes: orderNotes || undefined,
    currency: quote.currency,
  });
  return { status: 201, payload: { success: true, order } };
}
