import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { prisma } from "@/shared/db";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { getOrCreateUserNfcCard } from "@/features/nfc-card/services/nfc-card.service";
import {
  getUserNfcOrders,
  createNfcCardOrder,
  cancelPendingNfcOrderByUser,
  buildNfcDesignSnapshot,
  CARRIER_OPTIONS,
  ALLOWED_NFC_SHIPPING_COUNTRIES,
  BASE_CARD_PRICE,
  resolveCarrierInfo,
  resolveCountryCode,
} from "@/features/nfc-card/server/nfc-fulfillment.service";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import { CreateNfcOrderInput } from "@/features/nfc-card/types/nfc-orders.types";
import { LOCALE_COOKIE_NAME } from "@/shared/i18n/constants/locales";
import { resolveRequestLocale } from "@/shared/i18n/utils/accent-contrast";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveServiceErrorResponse } from "@/shared/lib/service-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

function asTrimmedString(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

export async function GET(req: NextRequest) {
  const t = getCommerceExtraApiCopy(resolveApiLocale(req));
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const orders = await getUserNfcOrders(auth.user.id);
    return NextResponse.json({
      success: true,
      orders,
      baseCardPrice: BASE_CARD_PRICE,
      carrierOptions: Object.values(CARRIER_OPTIONS),
      shippingCountries: ALLOWED_NFC_SHIPPING_COUNTRIES,
    });
  } catch (error) {
    console.error("GET /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: t.nfcOrdersFetchErr }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(req));

  const rateLimit = await enforceRateLimitAsync(req, "nfc_order_create", { maxAttempts: 10, windowMs: 60 * 1000 });
  if (rateLimit) return rateLimit;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }

    const recipientName = asTrimmedString(body.recipientName);
    const phoneNumber = asTrimmedString(body.phoneNumber);
    const city = asTrimmedString(body.city);
    const streetAddress = asTrimmedString(body.streetAddress);
    const district = asTrimmedString(body.district);
    const postalCode = asTrimmedString(body.postalCode);
    const country = resolveCountryCode(body.country);

    if (!recipientName) {
      return NextResponse.json({ success: false, error: t.nfcRecipientReq }, { status: 400 });
    }
    if (!phoneNumber) {
      return NextResponse.json({ success: false, error: t.nfcPhoneReq }, { status: 400 });
    }
    if (!city) {
      return NextResponse.json({ success: false, error: t.nfcCityReq }, { status: 400 });
    }
    if (!streetAddress) {
      return NextResponse.json({ success: false, error: t.nfcAddressReq }, { status: 400 });
    }

    if (typeof body.cardId === "string" && body.cardId.trim()) {
      const ownedCard = await prisma.nfcCard.findFirst({
        where: { id: body.cardId.trim(), userId: auth.user.id },
        select: { id: true },
      });
      if (!ownedCard) {
        return NextResponse.json({ success: false, error: t.nfcForbiddenCard }, { status: 403 });
      }
    }

    const cardDto = await getOrCreateUserNfcCard(auth.user.id);
    const designSnapshot = buildNfcDesignSnapshot(cardDto);
    const carrierInfo = resolveCarrierInfo(body.carrier);
    const totalAmount = BASE_CARD_PRICE + carrierInfo.cost;

    const liveGateway = await prisma.paymentGateway.findFirst({
      where: { isEnabled: true, isTestMode: false, supportedCurrencies: { has: "SAR" } },
      orderBy: { sortOrder: "asc" },
    });

    if (liveGateway) {
      // Mark older abandoned pending orders (> 30 minutes old) cancelled to prevent duplicate clutter
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      await prisma.nfcCardOrder.updateMany({
        where: {
          userId: auth.user.id,
          status: "PENDING_PAYMENT",
          createdAt: { lt: thirtyMinutesAgo },
        },
        data: { status: "CANCELLED" },
      }).catch(() => {});

      const clientTxId = `nfc_${crypto.randomUUID()}`;
      const order = await prisma.nfcCardOrder.create({
        data: {
          userId: auth.user.id,
          cardId: cardDto.id,
          designSnapshot: designSnapshot as unknown as Prisma.InputJsonValue,
          isSandbox: false,
          recipientName: recipientName.slice(0, 100),
          phoneNumber: phoneNumber.slice(0, 30),
          country,
          city: city.slice(0, 60),
          district: district ? district.slice(0, 60) : null,
          streetAddress: streetAddress.slice(0, 200),
          postalCode: postalCode ? postalCode.slice(0, 20) : null,
          carrier: carrierInfo.code,
          status: "PENDING_PAYMENT",
          paymentTxId: clientTxId,
          amountTotal: totalAmount,
          shippingCost: carrierInfo.cost,
          currency: "SAR",
          gatewayCode: liveGateway.code,
        },
      });
      const reqLocale = resolveRequestLocale(req.cookies.get(LOCALE_COOKIE_NAME)?.value, req.headers.get("accept-language"));
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || req.nextUrl.origin || "").replace(/\/$/, "");
      const psp = await createLivePspCheckoutSession({
        gatewayCode: liveGateway.code,
        referenceId: clientTxId,
        amount: totalAmount,
        currency: "SAR",
        title: reqLocale === "ar" ? `بطاقة NFC الذكية (${carrierInfo.nameAr})` : `Smart NFC Card (${carrierInfo.code})`,
        buyerEmail: auth.user.email || "nfc@anlinks.dev",
        buyerName: recipientName.slice(0, 100),
        successUrl: `${baseUrl}/dashboard/nfc-card?order_paid=${order.id}`,
        cancelUrl: `${baseUrl}/dashboard/nfc-card?order_cancelled=1`,
        callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(liveGateway.code)}`,
        metadata: { nfcOrderId: order.id, referenceId: clientTxId, userId: auth.user.id },
        publishableKey: liveGateway.publishableKey,
        secretKeyEncrypted: liveGateway.secretKeyEncrypted,
      });
      if (!psp.ok || !psp.checkoutUrl) {
        await prisma.nfcCardOrder.delete({ where: { id: order.id } }).catch(() => {});
        return NextResponse.json(
          { success: false, error: psp.error || t.nfcLivePspReq },
          { status: 402 }
        );
      }
      if (psp.providerTxId && psp.providerTxId !== clientTxId) {
        await prisma.nfcCardOrder.update({
          where: { id: order.id },
          data: { paymentTxId: psp.providerTxId },
        });
      }
      return NextResponse.json({ success: true, pending: true, checkoutUrl: psp.checkoutUrl, order }, { status: 201 });
    }

    if (process.env.NODE_ENV === "production" && process.env.ALLOW_NFC_SANDBOX_CHECKOUT !== "true") {
      return NextResponse.json(
        { success: false, error: t.nfcLiveGatewayReq },
        { status: 402 }
      );
    }

    const order = await createNfcCardOrder(auth.user.id, {
      cardId: cardDto.id,
      recipientName,
      phoneNumber,
      country,
      city,
      district: district || undefined,
      streetAddress,
      postalCode: postalCode || undefined,
      carrier: carrierInfo.code as CreateNfcOrderInput["carrier"],
    });
    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (error) {
    console.error("POST /api/nfc-card/orders error:", error);
    return NextResponse.json({ success: false, error: t.nfcOrderCreateErr }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(locale);

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const rateLimit = await enforceRateLimitAsync(req, "nfc_order_cancel", { maxAttempts: 15, windowMs: 60 * 1000 }, auth.user.id);
    if (rateLimit) return rateLimit;
    const orderId = req.nextUrl.searchParams.get("id")?.trim();
    if (!orderId) {
      return NextResponse.json({ success: false, error: t.nfcOrderIdReq }, { status: 400 });
    }
    const cancelled = await cancelPendingNfcOrderByUser(auth.user.id, orderId);
    return NextResponse.json({ success: true, order: cancelled });
  } catch (error) {
    const resolved = resolveServiceErrorResponse(error, locale, t.nfcCancelErr, 500);
    return safeApiErrorResponse(error, resolved.message, resolved.status, "NFC orders DELETE error", locale);
  }
}
