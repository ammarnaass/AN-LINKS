import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";

function verifyClaimCookie(cookieVal: string | undefined, ref: string): boolean {
  if (!cookieVal || !ref) return false;
  const secret = resolveMediaEntitlementSecret();
  const expected = crypto.createHmac("sha256", secret).update(`claim:${ref}`).digest("hex");
  const a = Buffer.from(cookieVal);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signClaimCookieValue(ref: string): string {
  const secret = resolveMediaEntitlementSecret();
  return crypto.createHmac("sha256", secret).update(`claim:${ref}`).digest("hex");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const limited = await enforceRateLimitAsync(request, "bio_checkout_claim", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  try {
    const { username } = await params;
    const body = await request.json().catch(() => ({}));
    const ref = typeof body.ref === "string" ? body.ref.trim() : "";
    const kind = body.kind === "booking" ? "booking" : "order";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!ref) {
      return NextResponse.json({ success: false, error: "مرجع المعاملة مطلوب" }, { status: 400 });
    }

    const cookieMatch = verifyClaimCookie(request.cookies.get("anlinks_claim_sig")?.value, ref);

    const creator = await prisma.user.findUnique({
      where: { username: username.toLowerCase().trim() },
      select: { id: true },
    });
    if (!creator) {
      return NextResponse.json({ success: false, error: "الحساب غير موجود" }, { status: 404 });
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
        return NextResponse.json({ success: false, error: "الحجز غير موجود" }, { status: 404 });
      }
      if (!cookieMatch && (!email || booking.clientEmail.toLowerCase() !== email)) {
        return NextResponse.json({ success: false, error: "تعذر التحقق من ملكية الحجز" }, { status: 403 });
      }
      if (booking.status === "PENDING_PAYMENT") {
        return NextResponse.json({ success: true, pending: true, status: booking.status });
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
        OR: [{ clientReferenceId: ref }, { gatewayTxId: ref }, { id: ref }],
      },
      include: { product: true },
    });
    if (!order) {
      return NextResponse.json({ success: false, error: "الطلب غير موجود" }, { status: 404 });
    }
    if (!cookieMatch && (!email || order.buyerEmail.toLowerCase() !== email)) {
      return NextResponse.json({ success: false, error: "تعذر التحقق من ملكية الطلب" }, { status: 403 });
    }
    if (order.status !== "PAID") {
      return NextResponse.json({ success: true, pending: true, status: order.status });
    }

    const isGated = order.product.productType === "LOCKED_MEDIA";
    const entitlementToken = isGated
      ? createEntitlementToken(order.productId, order.buyerEmail, resolveMediaEntitlementSecret())
      : null;

    const bumpOrders = await prisma.digitalOrder.findMany({
      where: { parentOrderId: order.id, status: "PAID" },
      include: { product: true },
    });

    const bumpItems = bumpOrders.map((b) => ({
      orderId: b.id,
      productId: b.productId,
      productTitle: b.product.title,
      productType: b.product.productType,
      deliveryUrl: b.deliveryUrl || b.product.fileUrl,
      amount: b.amount,
      isOrderBump: true,
    }));

    return NextResponse.json({
      success: true,
      pending: false,
      productId: order.productId,
      productType: order.product.productType,
      entitlementToken,
      deliveryUrl: isGated ? null : (order.deliveryUrl || order.product.fileUrl),
      hasBumpItems: bumpItems.length > 0,
      bumpItems,
      message: isGated
        ? "تم فتح قفل المحتوى الحصري بنجاح 🎉"
        : "تم تأكيد شرائك! يمكنك تحميل منتجك الآن 🎉",
    });
  } catch (err) {
    console.error("Claim checkout error:", err);
    return NextResponse.json({ success: false, error: "فشل التحقق من حالة الدفع" }, { status: 500 });
  }
}
