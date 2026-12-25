import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { createLivePspCheckoutSession } from "@/features/payments/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { NfcCarrierProductConfig, NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type {
  NfcCarrierOption,
  NfcDesignSnapshot,
  NfcOrderQuote,
} from "../types/nfc-orders.types";
import type { NfcCheckoutCopy, NfcCheckoutFields } from "./nfc-checkout.request.helper";
import type { NfcLivePaymentGateway } from "./nfc-checkout.gateway.service";
import {
  computeNfcLiveSettlement,
  type NfcCurrencyCatalog,
} from "./nfc-checkout.settlement.helper";

export async function submitLiveGatewayOrder(params: {
  userId: string;
  userEmail?: string | null;
  reqLocale: Locale;
  origin: string;
  t: NfcCheckoutCopy;
  fields: NfcCheckoutFields;
  country: string;
  carrierCfg: NfcCarrierProductConfig;
  carrierInfo: NfcCarrierOption;
  cardDto: NfcCardConfigDTO;
  designSnapshot: NfcDesignSnapshot;
  programmedUrl: string;
  liveGateway: NfcLivePaymentGateway;
  catalog: NfcCurrencyCatalog;
  quote: NfcOrderQuote;
  productConfig: NfcProductConfig;
}) {
  const {
    userId,
    userEmail,
    reqLocale,
    origin,
    t,
    fields,
    country,
    carrierCfg,
    carrierInfo,
    cardDto,
    designSnapshot,
    programmedUrl,
    liveGateway,
    catalog,
    quote,
    productConfig,
  } = params;
  const {
    recipientName,
    phoneNumber,
    city,
    district,
    streetAddress,
    postalCode,
    orderNotes,
    idempotencyKey,
  } = fields;

  const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
  await prisma.nfcCardOrder.updateMany({
    where: { userId, status: "PENDING_PAYMENT", createdAt: { lt: thirtyMinutesAgo } },
    data: { status: "CANCELLED" },
  }).catch(() => {});

  const settlement = computeNfcLiveSettlement({ quote, productConfig, liveGateway, catalog });
  const clientTxId = `nfc_${crypto.randomUUID()}`;
  const order = await prisma.nfcCardOrder.create({
    data: {
      userId, cardId: cardDto.id, designSnapshot: designSnapshot as unknown as Prisma.InputJsonValue,
      programmedUrl, clientReferenceId: clientTxId, idempotencyKey, isSandbox: false,
      recipientName: recipientName.slice(0, 100), phoneNumber: phoneNumber.slice(0, 30), country,
      city: city.slice(0, 60), district: district ? district.slice(0, 60) : null,
      streetAddress: streetAddress.slice(0, 200), postalCode: postalCode ? postalCode.slice(0, 20) : null,
      orderNotes: orderNotes || null, carrier: carrierCfg.code, status: "PENDING_PAYMENT", paymentTxId: clientTxId,
      quantity: quote.quantity, unitPrice: settlement.unitConverted, discountAmount: settlement.discountConverted, couponCode: quote.couponCode,
      amountTotal: settlement.settlementTotal, shippingCost: settlement.shippingConverted, currency: settlement.settlementCurrency,
      presentmentCurrency: quote.currency, presentmentAmount: quote.totalAmount, settlementCurrency: settlement.settlementCurrency, settlementAmount: settlement.settlementTotal,
      baseCurrency: catalog.baseCurrency, baseAmount: settlement.baseAmountSnapshot, fxRateApplied: settlement.fxRateApplied, gatewayCode: liveGateway.code,
    },
  });

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || origin || "").replace(/\/$/, "");
  const psp = await createLivePspCheckoutSession({
    gatewayCode: liveGateway.code, referenceId: clientTxId, amount: settlement.settlementTotal, currency: settlement.settlementCurrency,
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
