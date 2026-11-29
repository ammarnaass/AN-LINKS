import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";
import { enqueueWebhookEvent } from "@/features/webhooks";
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
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate.service";
import {
  assertProductStockAvailable,
  resolveEffectiveProductPrice,
} from "@/features/scarcity/server/geo-pricing.service";
import { notifyNewSale } from "@/features/notifications/server/web-push.service";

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
    const gatewayCodeInput = typeof body.gatewayCode === "string" ? body.gatewayCode.trim() : "";

    if (!productId || !buyerEmail || !EMAIL_REGEX.test(buyerEmail)) {
      return NextResponse.json({ success: false, error: "يرجى إدخال بريد إلكتروني صحيح لإتمام الطلب" }, { status: 400 });
    }

    const creator = await prisma.user.findUnique({
      where: { username: username.toLowerCase().trim() },
      select: { id: true, isSuspended: true },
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

    const effectivePrice = resolveEffectiveProductPrice(product);
    const pricedProduct = { ...product, price: effectivePrice };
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
      } else {
        isSandboxOrder = true;
      }
    }

    const platformCommissionRate = await resolveCreatorPlanCommissionRate(prisma, creator.id);
    const { gatewayFeeAmount, creatorNetAmount } = calculateCommerceSettlement({
      amount: effectivePrice,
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
          amount: effectivePrice,
          currency: product.currency,
          status: isPendingLive ? "PENDING" : "PAID",
          gatewayCode: resolvedGatewayCode,
          gatewayTxId,
          clientReferenceId,
          isSandbox: isSandboxOrder,
          platformCommissionRate,
          gatewayFeeAmount,
          creatorNetAmount,
          deliveryUrl: isPendingLive || isGatedMedia ? null : product.fileUrl,
          affiliateCode: rawRefCode,
        },
      });
      if (!isPendingLive) {
        await tx.digitalProduct.update({ where: { id: product.id }, data: { salesCount: { increment: 1 } } });
        if (typeof tx.creatorLedgerEntry?.upsert === "function" && !isSandboxOrder && creatorNetAmount > 0) {
          await tx.creatorLedgerEntry.upsert({
            where: { idempotencyKey: `order:${created.id}` },
            update: {},
            create: {
              userId: creator.id,
              type: "CREDIT",
              sourceType: "DIGITAL_ORDER",
              sourceId: created.id,
              amount: creatorNetAmount,
              currency: product.currency,
              description: `بيع منتج رقمي: ${product.title}`,
              idempotencyKey: `order:${created.id}`,
            },
          });
        }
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

    if (!isPendingLive) {
      void notifyNewSale(creator.id, {
        productTitle: product.title,
        amount: totalPayableAmount,
        orderId: order.id,
      }).catch(() => {});

      void enqueueWebhookEvent({
        creatorId: creator.id,
        event: "order.completed",
        payload: {
          orderId: order.id, productId: product.id, productTitle: product.title, productType: product.productType,
          buyerEmail, amount: totalPayableAmount, currency: product.currency, gatewayCode: resolvedGatewayCode,
          isSandbox: isSandboxOrder, createdAt: order.createdAt, hasOrderBump: bumpRes.hasBump,
        },
      }).catch((err) => console.error("Webhook order.completed failed:", err));

      if (rawRefCode) {
        void recordAffiliateConversionIfAttributed({
          orderId: order.id, creatorId: creator.id, grossAmount: totalPayableAmount, refCode: rawRefCode, buyerEmail,
        }).catch(() => {});
      }
    }

    const message = isPendingLive ? "جاري تحويلك لإتمام الدفع بأمان..."
      : product.productType === "TIP" ? "شكراً لدعمك الكريم! تم تسجيل مساهمتك بنجاح ❤️"
        : isGatedMedia ? "تم فتح قفل المحتوى الحصري بنجاح 🎉"
          : "تمت عملية الشراء بنجاح! يمكنك تحميل منتجك الآن 🎉";

    const res = NextResponse.json({
      success: true, pending: isPendingLive, checkoutUrl: liveCheckoutUrl, claimRef: clientReferenceId,
      orderId: order.id, isSandbox: isSandboxOrder, gatewayCode: resolvedGatewayCode, entitlementToken,
      hasOrderBump: bumpRes.hasBump, totalPaid: totalPayableAmount,
      deliveryUrl: isPendingLive || isGatedMedia ? null : order.deliveryUrl, message,
    });
    if (isPendingLive) {
      const sig = crypto.createHmac("sha256", resolveMediaEntitlementSecret()).update(`claim:${clientReferenceId}`).digest("hex");
      res.cookies.set("anlinks_claim_sig", sig, {
        httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 3600,
      });
    }
    return res;
  } catch (error) {
    console.error("Digital checkout error:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ أثناء إتمام العملية" }, { status: 500 });
  }
}
