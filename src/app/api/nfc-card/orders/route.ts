import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";
import {
  getUserNfcOrders,
  createNfcCardOrder,
  CARRIER_OPTIONS,
  BASE_CARD_PRICE,
  resolveCarrierInfo,
} from "@/features/nfc-card/server/nfc-fulfillment.service";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import { CreateNfcOrderInput } from "@/features/nfc-card/types/nfc-orders.types";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const orders = await getUserNfcOrders(session.user.id);
    return NextResponse.json({
      success: true,
      orders,
      baseCardPrice: BASE_CARD_PRICE,
      carrierOptions: Object.values(CARRIER_OPTIONS),
    });
  } catch (error) {
    console.error("GET /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: "فشل جلب طلبات البطاقات" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const rateLimit = await enforceRateLimitAsync(req, "nfc_order_create", { maxAttempts: 10, windowMs: 60 * 1000 });
  if (rateLimit) return rateLimit;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as Partial<CreateNfcOrderInput>;

    if (!body.recipientName?.trim()) {
      return NextResponse.json({ success: false, error: "اسم المستلم مطلوب" }, { status: 400 });
    }
    if (!body.phoneNumber?.trim()) {
      return NextResponse.json({ success: false, error: "رقم الجوال للتوصيل مطلوب" }, { status: 400 });
    }
    if (!body.city?.trim()) {
      return NextResponse.json({ success: false, error: "المدينة مطلوبة" }, { status: 400 });
    }
    if (!body.streetAddress?.trim()) {
      return NextResponse.json({ success: false, error: "العنوان الوطني أو اسم الشارع مطلوب" }, { status: 400 });
    }

    let verifiedCardId: string | null = null;
    if (body.cardId) {
      const ownedCard = await prisma.nfcCard.findFirst({
        where: { id: body.cardId, userId: session.user.id },
        select: { id: true },
      });
      if (!ownedCard) {
        return NextResponse.json({ success: false, error: "البطاقة غير موجودة أو غير مصرح بطلبها" }, { status: 403 });
      }
      verifiedCardId = ownedCard.id;
    }

    const carrierInfo = resolveCarrierInfo(body.carrier || "SMSA");
    const totalAmount = BASE_CARD_PRICE + carrierInfo.cost;
    const liveGateway = await prisma.paymentGateway.findFirst({
      where: { isEnabled: true, isTestMode: false, supportedCurrencies: { has: "SAR" } },
      orderBy: { sortOrder: "asc" },
    });

    if (liveGateway) {
      const clientTxId = `nfc_${crypto.randomUUID()}`;
      const order = await prisma.nfcCardOrder.create({
        data: {
          userId: session.user.id,
          cardId: verifiedCardId,
          recipientName: body.recipientName.trim().slice(0, 100),
          phoneNumber: body.phoneNumber.trim().slice(0, 30),
          country: "SA",
          city: body.city.trim().slice(0, 60),
          district: body.district?.trim().slice(0, 60) || null,
          streetAddress: body.streetAddress.trim().slice(0, 200),
          postalCode: body.postalCode?.trim().slice(0, 20) || null,
          carrier: carrierInfo.code,
          status: "PENDING_PAYMENT",
          paymentTxId: clientTxId,
          amountTotal: totalAmount,
          shippingCost: carrierInfo.cost,
          currency: "SAR",
        },
      });
      const baseUrl = (process.env.NEXTAUTH_URL || req.nextUrl.origin || "").replace(/\/$/, "");
      const psp = await createLivePspCheckoutSession({
        gatewayCode: liveGateway.code,
        referenceId: clientTxId,
        amount: totalAmount,
        currency: "SAR",
        title: `بطاقة NFC الذكية (${carrierInfo.nameAr})`,
        buyerEmail: session.user.email || "nfc@anlinks.dev",
        buyerName: body.recipientName.trim().slice(0, 100),
        successUrl: `${baseUrl}/dashboard/nfc-card?order_paid=${order.id}`,
        cancelUrl: `${baseUrl}/dashboard/nfc-card?order_cancelled=1`,
        callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(liveGateway.code)}`,
        metadata: { nfcOrderId: order.id, referenceId: clientTxId, userId: session.user.id },
        publishableKey: liveGateway.publishableKey,
        secretKeyEncrypted: liveGateway.secretKeyEncrypted,
      });
      if (!psp.ok || !psp.checkoutUrl) {
        await prisma.nfcCardOrder.delete({ where: { id: order.id } }).catch(() => {});
        return NextResponse.json(
          { success: false, error: psp.error || "يتطلب طلب البطاقة إتمام الدفع عبر البوابة المعتمدة" },
          { status: 402 }
        );
      }
      if (psp.providerTxId && psp.providerTxId !== clientTxId) {
        await prisma.nfcCardOrder.update({ where: { id: order.id }, data: { paymentTxId: psp.providerTxId } }).catch(() => {});
      }
      return NextResponse.json({ success: true, pending: true, checkoutUrl: psp.checkoutUrl, order }, { status: 201 });
    }

    if (process.env.NODE_ENV === "production" && process.env.ALLOW_NFC_SANDBOX_CHECKOUT !== "true") {
      return NextResponse.json(
        { success: false, error: "يرجى تفعيل بوابة دفع حية لإتمام طلب البطاقة الفيزيائية" },
        { status: 402 }
      );
    }

    const order = await createNfcCardOrder(session.user.id, { ...(body as CreateNfcOrderInput), cardId: verifiedCardId ?? undefined });
    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (error) {
    console.error("POST /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: "فشل إنشاء طلب البطاقة" }, { status: 500 });
  }
}
