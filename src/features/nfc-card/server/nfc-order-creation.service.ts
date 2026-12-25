import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type {
  CreateNfcOrderInput,
  NfcDesignSnapshot,
  NfcOrderDTO,
  NfcOrderQuote,
} from "../types/nfc-orders.types";
import { getOrCreateUserNfcCard } from "./nfc-card.service";
import { computeNfcOrderQuote, resolveProgrammedUrl } from "./nfc-pricing.service";
import {
  buildNfcDesignSnapshot,
  formatNfcOrderDTO,
  resolveCarrierInfo,
  resolveCountryCode,
} from "./nfc-fulfillment.helper";

export async function createNfcCardOrder(
  userId: string,
  input: CreateNfcOrderInput,
  precomputed?: { cardDto?: NfcCardConfigDTO; quote?: NfcOrderQuote }
): Promise<NfcOrderDTO> {
  let cardDto = precomputed?.cardDto;
  if (!cardDto) {
    try {
      cardDto = await getOrCreateUserNfcCard(userId);
    } catch {
      cardDto = undefined;
    }
  }

  const quote =
    precomputed?.quote ??
    (await computeNfcOrderQuote({
      material: cardDto?.material,
      quantity: input.quantity,
      country: input.country,
      carrier: input.carrier,
      couponCode: input.couponCode,
      requestedCurrency: input.currency,
      userId,
    }));

  const carrier = resolveCarrierInfo(input.carrier || quote.carrier);
  const country = resolveCountryCode(input.country || quote.country);
  const resolvedCardId = input.cardId || cardDto?.id || null;
  const designSnapshot: NfcDesignSnapshot | null = cardDto ? buildNfcDesignSnapshot(cardDto) : null;
  const programmedUrl = cardDto ? resolveProgrammedUrl(cardDto) : null;

  const order = await prisma.$transaction(async (tx) => {
    if (quote.couponCode) {
      await tx.promotionCoupon.updateMany({
        where: {
          code: quote.couponCode,
          isActive: true,
          OR: [{ maxUses: null }, { usedCount: { lt: 1000000 } }],
        },
        data: { usedCount: { increment: 1 } },
      });
    }
    return tx.nfcCardOrder.create({
      data: {
        userId,
        cardId: resolvedCardId,
        designSnapshot: designSnapshot ? (designSnapshot as unknown as Prisma.InputJsonValue) : undefined,
        programmedUrl,
        idempotencyKey: input.idempotencyKey || null,
        isSandbox: true,
        recipientName: input.recipientName.trim().slice(0, 100),
        phoneNumber: input.phoneNumber.trim().slice(0, 30),
        country,
        city: input.city.trim().slice(0, 60),
        district: input.district?.trim().slice(0, 60) || null,
        streetAddress: input.streetAddress.trim().slice(0, 200),
        postalCode: input.postalCode?.trim().slice(0, 20) || null,
        orderNotes: input.orderNotes?.trim().slice(0, 400) || null,
        carrier: carrier.code,
        status: "PAID_PENDING_PRINT",
        quantity: quote.quantity,
        unitPrice: quote.unitPrice,
        discountAmount: quote.discountAmount,
        couponCode: quote.couponCode,
        amountTotal: quote.totalAmount,
        shippingCost: quote.shippingCost,
        currency: quote.currency,
        presentmentCurrency: quote.currency,
        presentmentAmount: quote.totalAmount,
        paidAt: new Date(),
      },
    });
  });

  return formatNfcOrderDTO(order);
}
