import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import { generateZatcaPhase1TlvBase64 } from "@/shared/lib/zatca-tlv";
import { PAID_ORDER_STATUSES } from "./revenue-aggregation.helper";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

export interface CreatorOrderReceipt {
  orderId: string;
  sellerName: string;
  vatNumber: string | null;
  productTitle: string;
  buyerEmail: string;
  currency: string;
  subtotal: number;
  vatRate: number;
  taxAmount: number;
  totalWithVat: number;
  issuedAt: string;
  zatcaQr: string | null;
}

async function formatOrderReceipt(order: {
  id: string;
  creatorId: string;
  amount: number;
  currency: string;
  buyerEmail: string;
  createdAt: Date;
  product?: { title: string } | null;
}, locale: Locale = "ar"): Promise<CreatorOrderReceipt> {
  const copy = getCommercialApiCopy(locale);
  const profile = await prisma.profile.findUnique({
    where: { userId: order.creatorId },
    select: { displayName: true, vatNumber: true },
  });

  const sellerName = profile?.displayName?.trim() || copy.defaultSeller;
  const vatNumber = profile?.vatNumber?.trim() || null;
  const totalWithVat = Math.max(0, roundMoney(Number(order.amount), order.currency));
  const hasVat = Boolean(vatNumber && order.currency.toUpperCase() === "SAR");
  const vatRate = hasVat ? 0.15 : 0;

  const subtotal = hasVat
    ? roundMoney(totalWithVat / 1.15, order.currency)
    : totalWithVat;
  const taxAmount = hasVat
    ? roundMoney(totalWithVat - subtotal, order.currency)
    : 0;

  const zatcaQr =
    hasVat && vatNumber && totalWithVat > 0
      ? generateZatcaPhase1TlvBase64({
          sellerName,
          vatNumber,
          timestampIso: order.createdAt.toISOString(),
          totalWithVat,
          vatAmount: taxAmount,
        })
      : null;

  return {
    orderId: order.id,
    sellerName,
    vatNumber,
    productTitle: order.product?.title || copy.defaultProduct,
    buyerEmail: order.buyerEmail,
    currency: order.currency,
    subtotal,
    vatRate,
    taxAmount,
    totalWithVat,
    issuedAt: order.createdAt.toISOString(),
    zatcaQr,
  };
}

/** Builds a creator-scoped tax receipt with Saudi ZATCA Phase 1 TLV QR when vatNumber is present. */
export async function buildCreatorOrderReceipt(
  orderId: string,
  creatorId: string,
  locale: Locale = "ar"
): Promise<CreatorOrderReceipt> {
  const copy = getCommercialApiCopy(locale);
  const order = await prisma.digitalOrder.findFirst({
    where: { id: orderId, creatorId },
    include: { product: { select: { title: true } } },
  });

  if (!order) {
    throw new Error(copy.orderNotFound);
  }

  return formatOrderReceipt(order, locale);
}

/** Builds a buyer-scoped ZATCA tax receipt for paid orders matching the verified library email. */
export async function buildBuyerOrderReceipt(
  orderId: string,
  buyerEmail: string,
  locale: Locale = "ar"
): Promise<CreatorOrderReceipt> {
  const copy = getCommercialApiCopy(locale);
  const cleanEmail = buyerEmail.trim().toLowerCase();
  const order = await prisma.digitalOrder.findFirst({
    where: {
      id: orderId,
      buyerEmail: cleanEmail,
      status: { in: [...PAID_ORDER_STATUSES] },
      ...(process.env.NODE_ENV === "production" ? { isSandbox: false } : {}),
    },
    include: { product: { select: { title: true } } },
  });

  if (!order) {
    throw new Error(copy.orderNotFound);
  }

  return formatOrderReceipt(order, locale);
}
