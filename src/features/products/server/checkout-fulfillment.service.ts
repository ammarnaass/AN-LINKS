import { prisma } from "@/shared/db";
import { enqueueWebhookEvent } from "@/features/webhooks";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate.service";
import { notifyNewSale } from "@/features/notifications/server/web-push.service";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";
import { provisionCourseEnrollment } from "@/features/courses/server/course-enrollment.service";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { fulfillBundleDeliverables, type BundleDeliverableItem } from "./bundle-fulfillment.service";

export interface CompletedOrderFulfillmentParams {
  orderId: string;
  createdAt: Date;
  creatorId: string;
  whatsappEnabled?: boolean;
  productId: string;
  productTitle: string;
  productType: string;
  bundleProductIds?: string[];
  buyerEmail: string;
  buyerPhone?: string | null;
  amount: number;
  currency: string;
  gatewayCode: string;
  isSandbox: boolean;
  hasOrderBump: boolean;
  affiliateCode?: string | null;
  deliveryUrl?: string | null;
}

/** Runs post-payment fulfillment: LMS enrollment, bundle items, lead magnet capture, CRM, Push, WhatsApp, affiliate, and webhook. */
export async function runPaidOrderSideEffects(
  params: CompletedOrderFulfillmentParams
): Promise<{ coursePortalUrl: string | null; bundleDeliverables: BundleDeliverableItem[] }> {
  let coursePortalUrl: string | null = null;
  let bundleDeliverables: BundleDeliverableItem[] = [];

  if (params.productType === "BUNDLE" && params.bundleProductIds?.length) {
    bundleDeliverables = await fulfillBundleDeliverables({
      creatorId: params.creatorId,
      bundleProductIds: params.bundleProductIds,
      buyerEmail: params.buyerEmail,
      orderId: params.orderId,
    }).catch(() => []);
  }

  if (params.productType === "LEAD_MAGNET" && typeof prisma.creatorSubscriber?.upsert === "function") {
    await prisma.creatorSubscriber
      .upsert({
        where: { creatorId_email: { creatorId: params.creatorId, email: params.buyerEmail } },
        create: { creatorId: params.creatorId, email: params.buyerEmail, source: "lead_magnet", status: "ACTIVE" },
        update: { status: "ACTIVE" },
      })
      .catch(() => { });

    void enqueueWebhookEvent({
      creatorId: params.creatorId,
      event: "lead.collected",
      payload: {
        email: params.buyerEmail,
        phone: params.buyerPhone || null,
        source: "lead_magnet",
        productId: params.productId,
        productTitle: params.productTitle,
      },
    }).catch(() => { });
  }

  if (params.productType === "COURSE" || params.productType === "MEMBERSHIP") {
    const enrolled = await provisionCourseEnrollment({
      productId: params.productId,
      buyerEmail: params.buyerEmail,
      orderId: params.orderId,
      productType: params.productType,
    }).catch(() => null);
    if (enrolled) {
      coursePortalUrl = enrolled.portalUrl;
      void enqueueWebhookEvent({
        creatorId: params.creatorId,
        event: "course.enrolled",
        payload: {
          orderId: params.orderId,
          productId: params.productId,
          productTitle: params.productTitle,
          productType: params.productType,
          buyerEmail: params.buyerEmail,
          portalUrl: enrolled.portalUrl,
        },
      }).catch(() => { });
    }
  }

  void upsertAudienceCustomer({
    creatorId: params.creatorId,
    email: params.buyerEmail,
    phone: params.buyerPhone,
    tag: params.productType === "COURSE" || params.productType === "MEMBERSHIP" ? "طالب-دورة" : "مشتري-منتج",
    orderAmount: params.isSandbox ? 0 : params.amount,
  }).catch((err) => console.error("CRM customer upsert failed:", err));

  void notifyNewSale(params.creatorId, {
    productTitle: params.productTitle,
    amount: params.amount,
    orderId: params.orderId,
  }).catch(() => { });

  if (params.whatsappEnabled && params.buyerPhone) {
    const finalLink = coursePortalUrl || params.deliveryUrl || "";
    const msg = finalLink
      ? `تم تأكيد طلبك لـ "${params.productTitle}" بنجاح! رابط الوصول: ${finalLink}`
      : `شكراً لشرائك "${params.productTitle}" (${params.amount} ${params.currency}). تم تأكيد طلبك بنجاح.`;
    void sendWhatsAppMessage({ to: params.buyerPhone, text: msg }).catch(() => { });
  }

  void enqueueWebhookEvent({
    creatorId: params.creatorId,
    event: "order.completed",
    payload: {
      orderId: params.orderId,
      productId: params.productId,
      productTitle: params.productTitle,
      productType: params.productType,
      buyerEmail: params.buyerEmail,
      amount: params.amount,
      currency: params.currency,
      gatewayCode: params.gatewayCode,
      isSandbox: params.isSandbox,
      createdAt: params.createdAt,
      hasOrderBump: params.hasOrderBump,
    },
  }).catch((err) => console.error("Webhook order.completed failed:", err));

  if (params.affiliateCode) {
    void recordAffiliateConversionIfAttributed({
      orderId: params.orderId,
      creatorId: params.creatorId,
      grossAmount: params.amount,
      currency: params.currency,
      refCode: params.affiliateCode,
      buyerEmail: params.buyerEmail,
    }).catch(() => { });
  }

  return { coursePortalUrl, bundleDeliverables };
}

/** Records sales counter, coupon usage, and creator ledger credit inside checkout transaction. */
export async function applyImmediateOrderPaidEffectsTx(params: {
  tx: any;
  productId: string;
  productTitle: string;
  creatorId: string;
  orderId: string;
  currency: string;
  appliedCouponCode: string | null;
  isSandboxOrder: boolean;
  creatorNetAmount: number;
  stockLimit?: number | null;
}) {
  const { tx } = params;
  if (!params.isSandboxOrder) {
    if (typeof params.stockLimit === "number" && params.stockLimit > 0 && typeof tx.digitalProduct?.findUnique === "function") {
      const prod = await tx.digitalProduct.findUnique({
        where: { id: params.productId },
        select: { salesCount: true, stockLimit: true },
      });
      if (prod && typeof prod.stockLimit === "number" && prod.salesCount >= prod.stockLimit) {
        throw new Error("STOCK_EXHAUSTED");
      }
    }
    await tx.digitalProduct.update({ where: { id: params.productId }, data: { salesCount: { increment: 1 } } });
  }
  if (params.appliedCouponCode && tx.creatorCoupon?.updateMany) {
    if (typeof tx.creatorCoupon?.findFirst === "function") {
      const coupon = await tx.creatorCoupon.findFirst({
        where: { creatorId: params.creatorId, code: params.appliedCouponCode },
        select: { maxUses: true, usedCount: true },
      });
      if (coupon && typeof coupon.maxUses === "number" && coupon.usedCount >= coupon.maxUses) {
        throw new Error("COUPON_LIMIT_REACHED");
      }
    }
    await tx.creatorCoupon.updateMany({
      where: { creatorId: params.creatorId, code: params.appliedCouponCode },
      data: { usedCount: { increment: 1 } },
    });
  }
  if (typeof tx.creatorLedgerEntry?.upsert === "function" && !params.isSandboxOrder && params.creatorNetAmount > 0) {
    await tx.creatorLedgerEntry.upsert({
      where: { idempotencyKey: `order:${params.orderId}` },
      update: {},
      create: {
        userId: params.creatorId,
        type: "CREDIT",
        sourceType: "DIGITAL_ORDER",
        sourceId: params.orderId,
        amount: params.creatorNetAmount,
        currency: params.currency,
        description: `بيع منتج رقمي: ${params.productTitle}`,
        idempotencyKey: `order:${params.orderId}`,
      },
    });
  }
}

/** Resolves the localized confirmation message returned from digital store checkout. */
export function buildCheckoutResponseMessage(params: {
  isPendingLive: boolean;
  productType: string;
  isGatedMedia: boolean;
  coursePortalUrl: string | null;
}): string {
  if (params.isPendingLive) return "جاري تحويلك لإتمام الدفع بأمان...";
  if (params.productType === "TIP") return "شكراً لدعمك الكريم! تم تسجيل مساهمتك بنجاح ❤️";
  if (params.isGatedMedia) return "تم فتح قفل المحتوى الحصري بنجاح 🎉";
  if (params.productType === "LEAD_MAGNET") return "تم إرسال الدليل المجاني وتفعيله لك بنجاح 🎁";
  if (params.productType === "BUNDLE") return "تم تفعيل الباقة الكاملة وجميع محتوياتها بنجاح 📦";
  if (params.coursePortalUrl) return "تم تسجيلك بنجاح! يمكنك بدء الدراسة والوصول لجميع الدروس الآن 🎓";
  return "تمت عملية الشراء بنجاح! يمكنك تحميل منتجك الآن 🎉";
}
