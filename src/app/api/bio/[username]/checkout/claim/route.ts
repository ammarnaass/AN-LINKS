import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/shared/db";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";
import { PAID_ORDER_STATUSES, PAID_ORDER_STATUS_SET } from "@/features/orders/server/revenue-aggregation.helper";
import { fulfillDigitalOrderItem } from "@/features/products/server/order-fulfillment.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

function verifyClaimCookie(cookieVal: string | undefined, ref: string): boolean {
  if (!cookieVal || !ref) return false;
  const secret = resolveMediaEntitlementSecret();
  const expected = crypto.createHmac("sha256", secret).update(`claim:${ref}`).digest("hex");
  const a = Buffer.from(cookieVal);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const limited = await enforceRateLimitAsync(request, "bio_checkout_claim", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  try {
    const t = getPublicApiCopy(resolveApiLocale(request));
    const { username } = await params;
    const body = await request.json().catch(() => ({}));
    const ref = typeof body.ref === "string" ? body.ref.trim() : "";
    const kind = body.kind === "booking" ? "booking" : "order";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!ref) {
      return NextResponse.json({ success: false, error: t.txRefRequired }, { status: 400 });
    }

    const cookieMatch = verifyClaimCookie(request.cookies.get("anlinks_claim_sig")?.value, ref);

    const creator = await prisma.user.findUnique({
      where: { username: username.toLowerCase().trim() },
      select: { id: true },
    });
    if (!creator) {
      return NextResponse.json({ success: false, error: t.accountMissing }, { status: 404 });
    }

    if (kind === "booking") {
      const booking = await prisma.appointmentBooking.findFirst({
        where: {
          creatorId: creator.id,
          OR: [{ clientReferenceId: ref }, { paymentId: ref }, { id: ref }],
        },
        include: { service: true },
      });
      if (!booking) {
        return NextResponse.json({ success: false, error: t.bookingNotFound }, { status: 404 });
      }
      if (!cookieMatch && (!email || booking.clientEmail.toLowerCase() !== email)) {
        return NextResponse.json({ success: false, error: t.bookingOwnershipErr }, { status: 403 });
      }
      if (booking.status === "PENDING_PAYMENT") {
        return NextResponse.json({ success: true, pending: true, status: booking.status });
      }
      if (booking.status === "EXPIRED" || booking.status === "CANCELLED") {
        return NextResponse.json({
          success: false,
          pending: false,
          expiredOrCancelled: true,
          status: booking.status,
        });
      }
      return NextResponse.json({
        success: true,
        pending: false,
        booking: {
          id: booking.id,
          clientName: booking.clientName,
          startTime: booking.startTime,
          endTime: booking.endTime,
          status: booking.status,
          amountPaid: booking.amountPaid,
          currency: booking.service.currency,
          meetingType: booking.service.meetingType,
          meetingLocation: booking.service.meetingLocation,
          meetingUrl: booking.meetingUrl,
        },
      });
    }

    const order = await prisma.digitalOrder.findFirst({
      where: {
        creatorId: creator.id,
        OR: [
          { clientReferenceId: ref },
          { id: ref },
          { AND: [{ gatewayTxId: ref }, { parentOrderId: null }] },
        ],
      },
      include: { product: true },
    });
    if (!order) {
      return NextResponse.json({ success: false, error: t.orderNotFound }, { status: 404 });
    }
    if (!cookieMatch && (!email || order.buyerEmail.toLowerCase() !== email)) {
      return NextResponse.json({ success: false, error: t.orderOwnershipErr }, { status: 403 });
    }
    if (!PAID_ORDER_STATUS_SET.has(order.status)) {
      return NextResponse.json({ success: true, pending: true, status: order.status });
    }

    const isGated = order.product.productType === "LOCKED_MEDIA";
    const mainAccess = await fulfillDigitalOrderItem({
      orderId: order.id,
      creatorId: order.creatorId,
      productId: order.productId,
      productTitle: order.product.title,
      productType: order.product.productType,
      bundleProductIds: order.product.bundleProductIds,
      buyerEmail: order.buyerEmail,
      vaultAssetKey: order.product.vaultAssetKey,
      fileUrl: order.product.fileUrl,
      existingDeliveryUrl: order.deliveryUrl,
      preserveExistingEnrollment: true,
    });

    const bumpOrders = await prisma.digitalOrder.findMany({
      where: { parentOrderId: order.id, status: { in: [...PAID_ORDER_STATUSES] } },
      include: { product: true },
    });

    const bumpItems = await Promise.all(
      bumpOrders.map(async (b) => {
        const bumpAccess = await fulfillDigitalOrderItem({
          orderId: b.id,
          creatorId: b.creatorId,
          productId: b.productId,
          productTitle: b.product.title,
          productType: b.product.productType,
          bundleProductIds: b.product.bundleProductIds,
          buyerEmail: order.buyerEmail,
          vaultAssetKey: b.product.vaultAssetKey,
          fileUrl: b.product.fileUrl,
          existingDeliveryUrl: b.deliveryUrl,
          preserveExistingEnrollment: true,
        });
        return {
          orderId: b.id,
          productId: b.productId,
          productTitle: b.product.title,
          productType: b.product.productType,
          deliveryUrl: bumpAccess.deliveryUrl,
          entitlementToken: bumpAccess.entitlementToken,
          bundleDeliverables: bumpAccess.bundleDeliverables,
          amount: b.amount,
          isOrderBump: true,
        };
      })
    );

    return NextResponse.json({
      success: true,
      pending: false,
      productId: order.productId,
      productType: order.product.productType,
      entitlementToken: mainAccess.entitlementToken,
      bundleDeliverables: mainAccess.bundleDeliverables,
      deliveryUrl: isGated ? null : mainAccess.deliveryUrl,
      hasBumpItems: bumpItems.length > 0,
      bumpItems,
      message: isGated
        ? t.unlockMediaOk
        : t.checkoutPaidOk,
    });
  } catch (err) {
    console.error("Claim checkout error:", err);
    return NextResponse.json({ success: false, error: getPublicApiCopy(resolveApiLocale(request)).claimVerifyErr }, { status: 500 });
  }
}
