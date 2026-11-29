import { prisma } from "@/shared/db";
import { generateZatcaPhase1TlvBase64 } from "@/features/payments/services/zatca-tlv.service";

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

/** Builds a creator-scoped tax receipt with Saudi ZATCA Phase 1 TLV QR when vatNumber is present. */
export async function buildCreatorOrderReceipt(
  orderId: string,
  creatorId: string
): Promise<CreatorOrderReceipt> {
  const order = await prisma.digitalOrder.findFirst({
    where: { id: orderId, creatorId },
    include: { product: { select: { title: true } } },
  });

  if (!order) {
    throw new Error("الطلب غير موجود");
  }

  const profile = await prisma.profile.findUnique({
    where: { userId: creatorId },
    select: { displayName: true, vatNumber: true },
  });

  const sellerName = profile?.displayName?.trim() || "متجر صانع المحتوى | AN LINKS";
  const vatNumber = profile?.vatNumber?.trim() || null;
  const totalWithVat = Math.max(0, Math.round(Number(order.amount) * 100) / 100);
  const hasVat = Boolean(vatNumber && order.currency.toUpperCase() === "SAR");
  const vatRate = hasVat ? 0.15 : 0;

  // Amount already charged to buyer is tax-inclusive when creator sets SAR price with VAT number
  const subtotal = hasVat
    ? Math.round((totalWithVat / 1.15) * 100) / 100
    : totalWithVat;
  const taxAmount = hasVat
    ? Math.round((totalWithVat - subtotal) * 100) / 100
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
    productTitle: order.product?.title || "منتج رقمي",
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
