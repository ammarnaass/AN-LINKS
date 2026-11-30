import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";
import {
  createEntitlementToken,
  resolveMediaEntitlementSecret,
} from "@/features/bio/services/gated-media.service";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import {
  calculateCommerceSettlement,
  resolveCreatorPlanCommissionRate,
} from "@/features/payments/services/settlement.service";
import {
  resolveOrderBumpForCheckout,
  createChildBumpOrderTx,
} from "@/features/products/server/order-bump.service";
import { assertProductStockAvailable } from "@/features/scarcity/server/geo-pricing.service";
import { resolveCheckoutUnitPricing } from "@/features/products/server/checkout-pricing.helper";
import {
  applyImmediateOrderPaidEffectsTx,
  buildCheckoutResponseMessage,
  runPaidOrderSideEffects,
} from "@/features/products/server/checkout-fulfillment.service";
import { resolveDigitalDeliveryUrl } from "@/features/products/server/digital-vault.service";

interface RouteParams {
  params: Promise<{ username: string }>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "bio_checkout", {
      maxAttempts: 15,
      windowMs: 10 * 60 * 1000,
    });
    if (limited) return limited;

    const { username } = await params;
    const body = await request.json().catch(() => ({}));
    const productId = typeof body.productId === "string" ? body.productId.trim() : "";
    const buyerEmail = typeof body.buyerEmail === "string" ? body.buyerEmail.trim().toLowerCase() : "";
    const buyerPhone = typeof body.buyerPhone === "string" && body.buyerPhone.trim() ? body.buyerPhone.trim() : null;
    const utmSource = typeof body.utmSource === "string" && body.utmSource.trim() ? body.utmSource.trim() : null;
    const utmMedium = typeof body.utmMedium === "string" && body.utmMedium.trim() ? body.utmMedium.trim() : null;
    const utmCampaign = typeof body.utmCampaign === "string" && body.utmCampaign.trim() ? body.utmCampaign.trim() : null;
    const gatewayCodeInput = typeof body.gatewayCode === "string" ? body.gatewayCode.trim() : "";

    if (!productId || !buyerEmail || !EMAIL_REGEX.test(buyerEmail)) {
      return NextResponse.json({ success: false, error: "يرجى إدخال بريد إلكتروني صحيح لإتمام الطلب" }, { status: 400 });
    }

    const creator = await prisma.user.findUnique({
      where: { username: username.toLowerCase().trim() },
      select: { id: true, isSuspended: true, profile: { select: { whatsappAlertsEnabled: true } } },
    });
    if (!creator || creator.isSuspended) {
      return NextResponse.json({ success: false, error: "الحساب غير متاح" }, { status: 404 });
    }

    const product = await prisma.digitalProduct.findFirst({
      where: { id: productId, creatorId: creator.id, isActive: true },
    });
    if (!product) {
      return NextResponse.json({ success: false, error: "المنتج غير متاح حالياً" }, { status: 404 });
    }

    try {
      assertProductStockAvailable(product);
    } catch {
      return NextResponse.json({ success: false, error: "نفدت الكمية المتاحة لهذا المنتج" }, { status: 409 });
    }

    const countryHeader = request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country");
    const pricing = await resolveCheckoutUnitPricing({
      creatorId: creator.id,
      product,
      countryHeader,
      couponCodeInput: typeof body.couponCode === "string" ? body.couponCode : "",
    });
    if (!pricing.ok) {
      return NextResponse.json({ success: false, error: pricing.error || "كود الخصم غير صالح" }, { status: 400 });
    }
    const { finalUnitAmount, discountAmount, appliedCouponCode } = pricing;
    const pricedProduct = { ...product, price: finalUnitAmount };
    const bumpRes = await resolveOrderBumpForCheckout(pricedProduct, Boolean(body.includeOrderBump));
    const totalPayableAmount = bumpRes.totalAmount;
    const rawRefCode = request.cookies.get("anlinks_ref")?.value?.trim() || null;

    let resolvedGatewayCode = "free";
    let isSandboxOrder = false;
    let gatewayFeePercentage = 0;
    let gatewayFeeFixed = 0;
    let liveCheckoutUrl: string | undefined;
    const clientReferenceId = `ord_${crypto.randomUUID()}`;
    let gatewayTxId = clientReferenceId;

    if (totalPayableAmount > 0) {
      const gateway = await prisma.paymentGateway.findFirst({
        where: {
          ...(gatewayCodeInput ? { code: gatewayCodeInput } : {}),
          isEnabled: true,
          supportedCurrencies: { has: product.currency },
        },
        orderBy: { sortOrder: "asc" },
      });

      if (!gateway) {
        return NextResponse.json(
          { success: false, error: "لا توجد بوابة دفع مفعلة لهذه العملة حالياً" },
          { status: 400 }
        );
      }

      resolvedGatewayCode = gateway.code;
      gatewayFeePercentage = gateway.feePercentage || 0;
      gatewayFeeFixed = gateway.feeFixed || 0;

      if (!gateway.isTestMode) {
        const baseUrl = (process.env.NEXTAUTH_URL || request.nextUrl.origin || "").replace(/\/$/, "");
        const psp = await createLivePspCheckoutSession({
          gatewayCode: gateway.code,
          referenceId: clientReferenceId,
          amount: totalPayableAmount,
          currency: product.currency,
          title: bumpRes.hasBump ? `${product.title} + ${bumpRes.bumpProduct!.title}` : product.title,
          buyerEmail,
          successUrl: `${baseUrl}/${encodeURIComponent(username)}?payment=success&ref=${encodeURIComponent(clientReferenceId)}`,
          cancelUrl: `${baseUrl}/${encodeURIComponent(username)}?payment=cancelled`,
          callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(gateway.code)}`,
          metadata: { productId: product.id, bumpProductId: bumpRes.bumpProduct?.id || "", creatorId: creator.id, referenceId: clientReferenceId },
          publishableKey: gateway.publishableKey,
          secretKeyEncrypted: gateway.secretKeyEncrypted,
        });
        if (!psp.ok || !psp.checkoutUrl) {
          return NextResponse.json(
            { success: false, error: psp.error || "تتطلب بوابات الدفع الحية إتمام المصادقة عبر مزود الدفع الخارجي" },
            { status: 402 }
          );
        }
        liveCheckoutUrl = psp.checkoutUrl;
        gatewayTxId = psp.providerTxId || clientReferenceId;
      } else if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return NextResponse.json(
          { success: false, error: "بوابات الدفع الاختبارية غير مسموح بها في بيئة الإنتاج" },
          { status: 402 }
        );
      } else {
        isSandboxOrder = true;
      }
    }

    const platformCommissionRate = await resolveCreatorPlanCommissionRate(prisma, creator.id);
    const { gatewayFeeAmount, creatorNetAmount } = calculateCommerceSettlement({
      amount: finalUnitAmount,
      commissionRate: platformCommissionRate,
      gatewayFeePercentage,
      gatewayFeeFixed,
      isSandbox: isSandboxOrder,
    });

    const isPendingLive = Boolean(liveCheckoutUrl);
    const isGatedMedia = product.productType === "LOCKED_MEDIA";
    const entitlementToken = !isPendingLive && isGatedMedia
      ? createEntitlementToken(product.id, buyerEmail, resolveMediaEntitlementSecret())
      : null;

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.digitalOrder.create({
        data: {
          productId: product.id,
          creatorId: creator.id,
          buyerEmail,
          buyerPhone,
          couponCode: appliedCouponCode,
          discountAmount,
          utmSource,
          utmMedium,
          utmCampaign,
          amount: finalUnitAmount,
          currency: product.currency,
          status: isPendingLive ? "PENDING" : "PAID",
          gatewayCode: resolvedGatewayCode,
          gatewayTxId,
          clientReferenceId,
          isSandbox: isSandboxOrder,
          platformCommissionRate,
          gatewayFeeAmount,
          creatorNetAmount,
          deliveryUrl: isPendingLive
            ? null
            : resolveDigitalDeliveryUrl({
                productId: product.id,
                buyerEmail,
                productType: product.productType,
                vaultAssetKey: product.vaultAssetKey,
                fileUrl: product.fileUrl,
              }),
          affiliateCode: rawRefCode,
        },
      });
      if (!isPendingLive) {
        await applyImmediateOrderPaidEffectsTx({
          tx, productId: product.id, productTitle: product.title, creatorId: creator.id,
          orderId: created.id, currency: product.currency, appliedCouponCode, isSandboxOrder, creatorNetAmount,
          stockLimit: product.stockLimit,
        });
      }
      if (bumpRes.hasBump && bumpRes.bumpProduct) {
        await createChildBumpOrderTx({
          tx, mainProduct: pricedProduct, bumpProduct: bumpRes.bumpProduct, parentOrderId: created.id,
          buyerEmail, bumpPrice: bumpRes.bumpPrice, gatewayCode: resolvedGatewayCode, gatewayTxId,
          clientReferenceId, isSandbox: isSandboxOrder, platformCommissionRate, isPendingLive,
        });
      }
      return created;
    });

    let coursePortalUrl: string | null = null;
    let bundleDeliverables: { productId: string; productTitle: string; productType: string; accessUrl: string | null }[] = [];
    if (!isPendingLive) {
      const sideEffects = await runPaidOrderSideEffects({
        orderId: order.id, createdAt: order.createdAt, creatorId: creator.id,
        whatsappEnabled: Boolean(creator.profile?.whatsappAlertsEnabled),
        productId: product.id, productTitle: product.title, productType: product.productType,
        bundleProductIds: product.bundleProductIds,
        buyerEmail, buyerPhone, amount: totalPayableAmount, currency: product.currency,
        gatewayCode: resolvedGatewayCode, isSandbox: isSandboxOrder, hasOrderBump: bumpRes.hasBump,
        affiliateCode: rawRefCode, deliveryUrl: order.deliveryUrl,
      });
      coursePortalUrl = sideEffects.coursePortalUrl;
      bundleDeliverables = sideEffects.bundleDeliverables;
    }

    const message = buildCheckoutResponseMessage({
      isPendingLive, productType: product.productType, isGatedMedia, coursePortalUrl,
    });

    const res = NextResponse.json({
      success: true, pending: isPendingLive, checkoutUrl: liveCheckoutUrl, claimRef: clientReferenceId,
      orderId: order.id, isSandbox: isSandboxOrder, gatewayCode: resolvedGatewayCode, entitlementToken,
      hasOrderBump: bumpRes.hasBump, totalPaid: totalPayableAmount, bundleDeliverables,
      deliveryUrl: isPendingLive || isGatedMedia ? null : (coursePortalUrl || order.deliveryUrl), message,
    });
    if (isPendingLive) {
      const sig = crypto.createHmac("sha256", resolveMediaEntitlementSecret()).update(`claim:${clientReferenceId}`).digest("hex");
      res.cookies.set("anlinks_claim_sig", sig, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 3600 });
    }
    return res;
  } catch (error) {
    if (error instanceof Error && error.message === "STOCK_EXHAUSTED") {
      return NextResponse.json({ success: false, error: "نفدت الكمية المتاحة لهذا المنتج" }, { status: 409 });
    }
    if (error instanceof Error && error.message === "COUPON_LIMIT_REACHED") {
      return NextResponse.json({ success: false, error: "تم استنفاد الحد الأقصى لاستخدام كود الخصم" }, { status: 400 });
    }
    console.error("Digital checkout error:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ أثناء إتمام العملية" }, { status: 500 });
  }
}
