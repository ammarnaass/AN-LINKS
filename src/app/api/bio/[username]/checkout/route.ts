import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";
import {
  calculateCommerceSettlement,
  resolveCreatorPlanCommissionRate,
} from "@/features/payments/services/settlement.service";
import { resolveOrderBumpForCheckout } from "@/features/products/server/order-bump.service";
import { resolveCheckoutUnitPricing } from "@/features/products/server/checkout-pricing.helper";
import {
  buildCheckoutResponseMessage,
  runPaidOrderSideEffects,
} from "@/features/products/server/checkout-fulfillment.service";
import { resolvePrimaryCoursePortalUrl } from "@/features/products/server/order-access-email.helper";
import {
  parseBioCheckoutInput,
  persistBioCheckoutOrderTx,
  resolveBioGatewayAndSession,
} from "@/features/products/server/bio-checkout.helper";
import { assertProductStockAvailableWithPending } from "@/features/products/server/atomic-commerce-guards.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ username: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "bio_checkout", {
      maxAttempts: 15,
      windowMs: 10 * 60 * 1000,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const reqLocale = resolveApiLocale(request, typeof (body as { locale?: unknown })?.locale === "string" ? (body as { locale: string }).locale : null);
    const t = getPublicApiCopy(reqLocale);
    const { username } = await params;
    const input = parseBioCheckoutInput(body && typeof body === "object" ? body : {});
    if (!input) {
      return NextResponse.json({ success: false, error: t.checkoutBadEmail }, { status: 400 });
    }

    const creator = await prisma.user.findUnique({
      where: { username: username.toLowerCase().trim() },
      select: { id: true, isSuspended: true, profile: { select: { whatsappAlertsEnabled: true } } },
    });
    if (!creator || creator.isSuspended) {
      return NextResponse.json({ success: false, error: t.accountUnavailable }, { status: 404 });
    }

    const product = await prisma.digitalProduct.findFirst({
      where: { id: input.productId, creatorId: creator.id, isActive: true },
    });
    if (!product) {
      return NextResponse.json({ success: false, error: t.productUnavailable }, { status: 404 });
    }

    try {
      await assertProductStockAvailableWithPending(product);
    } catch {
      return NextResponse.json({ success: false, error: t.stockExhausted }, { status: 409 });
    }

    const countryHeader = request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country");
    const pricing = await resolveCheckoutUnitPricing({
      creatorId: creator.id,
      product,
      countryHeader,
      couponCodeInput: input.couponCode,
    });
    if (!pricing.ok) {
      return NextResponse.json({ success: false, error: pricing.error || t.invalidCoupon }, { status: 400 });
    }
    const { finalUnitAmount, discountAmount, appliedCouponCode } = pricing;
    const pricedProduct = { ...product, price: finalUnitAmount };
    const bumpRes = await resolveOrderBumpForCheckout(pricedProduct, input.includeOrderBump);
    if (bumpRes.hasBump && bumpRes.bumpProduct) {
      try {
        await assertProductStockAvailableWithPending(bumpRes.bumpProduct);
      } catch {
        return NextResponse.json({ success: false, error: t.bumpStockExhausted }, { status: 409 });
      }
    }

    const totalPayableAmount = bumpRes.totalAmount;
    const rawRefCode = request.cookies.get("anlinks_ref")?.value?.trim() || null;

    const gatewayRes = await resolveBioGatewayAndSession({
      totalPayableAmount,
      gatewayCodeInput: input.gatewayCodeInput,
      currency: product.currency,
      username,
      origin: request.nextUrl.origin || "",
      productId: product.id,
      productTitle: product.title,
      creatorId: creator.id,
      buyerEmail: input.buyerEmail,
      bumpProduct: bumpRes.bumpProduct,
    });
    if (!gatewayRes.ok) {
      return NextResponse.json({ success: false, error: gatewayRes.error }, { status: gatewayRes.status });
    }

    const {
      resolvedGatewayCode,
      isSandboxOrder,
      gatewayFeePercentage,
      gatewayFeeFixed,
      liveCheckoutUrl,
      clientReferenceId,
      gatewayTxId,
    } = gatewayRes;

    const platformCommissionRate = await resolveCreatorPlanCommissionRate(prisma, creator.id);
    const totalSettlement = calculateCommerceSettlement({
      amount: totalPayableAmount,
      commissionRate: platformCommissionRate,
      gatewayFeePercentage,
      gatewayFeeFixed,
      isSandbox: isSandboxOrder,
    });
    const pct = Math.max(0, Number(gatewayFeePercentage) || 0);
    const bumpGatewayFee =
      bumpRes.hasBump && !isSandboxOrder
        ? Math.round(bumpRes.bumpPrice * (pct / 100) * 100) / 100
        : 0;
    const gatewayFeeAmount =
      finalUnitAmount > 0
        ? Math.max(0, Math.round((totalSettlement.gatewayFeeAmount - bumpGatewayFee) * 100) / 100)
        : 0;
    const parentCommission = isSandboxOrder
      ? 0
      : Math.round(finalUnitAmount * (platformCommissionRate / 100) * 100) / 100;
    const creatorNetAmount = isSandboxOrder
      ? 0
      : Math.max(0, Math.round((finalUnitAmount - parentCommission - gatewayFeeAmount) * 100) / 100);

    const isPendingLive = Boolean(liveCheckoutUrl);
    const eligibleRefCode = !isSandboxOrder && totalPayableAmount > 0 ? rawRefCode : null;
    const isGatedMedia = product.productType === "LOCKED_MEDIA";
    const entitlementToken = !isPendingLive && isGatedMedia
      ? createEntitlementToken(product.id, input.buyerEmail, resolveMediaEntitlementSecret())
      : null;

    const order = await persistBioCheckoutOrderTx({
      product,
      pricedProduct,
      creatorId: creator.id,
      input,
      appliedCouponCode,
      discountAmount,
      finalUnitAmount,
      isPendingLive,
      resolvedGatewayCode,
      gatewayTxId,
      clientReferenceId,
      isSandboxOrder,
      platformCommissionRate,
      gatewayFeePercentage,
      gatewayFeeFixed: finalUnitAmount <= 0 ? gatewayFeeFixed : 0,
      gatewayFeeAmount,
      creatorNetAmount,
      affiliateCode: eligibleRefCode,
      preferredLocale: reqLocale,
      bumpRes,
    });

    let coursePortalUrl: string | null = null;
    let primaryDeliveryUrl: string | null = null;
    let bundleDeliverables: { productId: string; productTitle: string; productType: string; accessUrl: string | null }[] = [];
    if (!isPendingLive) {
      const sideEffects = await runPaidOrderSideEffects({
        orderId: order.id, createdAt: order.createdAt, creatorId: creator.id,
        whatsappEnabled: Boolean(creator.profile?.whatsappAlertsEnabled),
        productId: product.id, productTitle: product.title, productType: product.productType,
        bundleProductIds: product.bundleProductIds,
        buyerEmail: input.buyerEmail, buyerPhone: input.buyerPhone, amount: totalPayableAmount, currency: product.currency,
        gatewayCode: resolvedGatewayCode, isSandbox: isSandboxOrder, hasOrderBump: bumpRes.hasBump,
        affiliateCode: eligibleRefCode, deliveryUrl: order.deliveryUrl, locale: reqLocale,
      });
      coursePortalUrl = sideEffects.coursePortalUrl;
      bundleDeliverables = sideEffects.bundleDeliverables;
      primaryDeliveryUrl = resolvePrimaryCoursePortalUrl(coursePortalUrl, bundleDeliverables);
      if (primaryDeliveryUrl && typeof prisma.digitalOrder?.update === "function") {
        await prisma.digitalOrder.update({
          where: { id: order.id },
          data: { deliveryUrl: primaryDeliveryUrl },
        }).catch(() => {});
      }
    }

    const message = buildCheckoutResponseMessage({
      isPendingLive, productType: product.productType, isGatedMedia, coursePortalUrl, locale: reqLocale,
    });

    const res = NextResponse.json({
      success: true, pending: isPendingLive, checkoutUrl: liveCheckoutUrl, claimRef: clientReferenceId,
      orderId: order.id, isSandbox: isSandboxOrder, gatewayCode: resolvedGatewayCode, entitlementToken,
      hasOrderBump: bumpRes.hasBump, totalPaid: totalPayableAmount, bundleDeliverables,
      deliveryUrl: isPendingLive || isGatedMedia ? null : (primaryDeliveryUrl || order.deliveryUrl), message,
    });
    if (isPendingLive) {
      const sig = crypto.createHmac("sha256", resolveMediaEntitlementSecret()).update(`claim:${clientReferenceId}`).digest("hex");
      res.cookies.set("anlinks_claim_sig", sig, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 3600 });
    }
    return res;
  } catch (error) {
    const t = getPublicApiCopy(resolveApiLocale(request));
    if (error instanceof Error && error.message === "STOCK_EXHAUSTED") {
      return NextResponse.json({ success: false, error: t.stockExhausted }, { status: 409 });
    }
    if (error instanceof Error && error.message === "COUPON_LIMIT_REACHED") {
      return NextResponse.json({ success: false, error: t.couponLimitReached }, { status: 400 });
    }
    if (error instanceof Error && error.message === "CURRENCY_MISMATCH") {
      return NextResponse.json({ success: false, error: t.currencyMismatch }, { status: 400 });
    }
    console.error("Digital checkout error:", error);
    return NextResponse.json({ success: false, error: t.checkoutFailed }, { status: 500 });
  }
}
