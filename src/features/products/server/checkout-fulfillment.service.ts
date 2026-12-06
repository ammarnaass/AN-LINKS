import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate.service";
import { notifyNewSale } from "@/features/notifications/server/web-push.service";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";
import { provisionCourseEnrollment } from "@/features/courses/server/course-enrollment.service";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { fulfillBundleDeliverables, type BundleDeliverableItem } from "./bundle-fulfillment.service";
import { sendCourseOrBundleAccessEmail } from "./order-access-email.helper";
import { runInBackground } from "@/shared/lib/background-task";
import {
  incrementCreatorCouponAtomicTx,
  incrementProductSalesAtomicTx,
} from "./atomic-commerce-guards.helper";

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
  const outboxTasks: Promise<unknown>[] = [];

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

    outboxTasks.push(
      enqueueWebhookEvent({
        creatorId: params.creatorId,
        event: "lead.collected",
        payload: {
          email: params.buyerEmail,
          phone: params.buyerPhone || null,
          source: "lead_magnet",
          productId: params.productId,
          productTitle: params.productTitle,
        },
      }).catch((err) => console.error("Webhook lead.collected failed:", err))
    );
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
      outboxTasks.push(
        enqueueWebhookEvent({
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
        }).catch((err) => console.error("Webhook course.enrolled failed:", err))
      );
    }
  }

  if (
    coursePortalUrl ||
    bundleDeliverables.some((d) => (d.productType === "COURSE" || d.productType === "MEMBERSHIP") && d.accessUrl)
  ) {
    await runInBackground(() =>
      sendCourseOrBundleAccessEmail({
        buyerEmail: params.buyerEmail,
        productTitle: params.productTitle,
        coursePortalUrl,
        bundleDeliverables,
      }).catch(() => {})
    );
  }

  await runInBackground(() =>
    upsertAudienceCustomer({
      creatorId: params.creatorId,
      email: params.buyerEmail,
      phone: params.buyerPhone,
      tag: params.productType === "COURSE" || params.productType === "MEMBERSHIP" ? "طالب-دورة" : "مشتري-منتج",
      orderAmount: params.isSandbox ? 0 : params.amount,
    })
  );

  await runInBackground(() =>
    notifyNewSale(params.creatorId, {
      productTitle: params.productTitle,
      amount: params.amount,
      orderId: params.orderId,
    })
  );

  if (params.whatsappEnabled && params.buyerPhone) {
    const finalLink = coursePortalUrl || params.deliveryUrl || "";
    const msg = finalLink
      ? `تم تأكيد طلبك لـ "${params.productTitle}" بنجاح! رابط الوصول: ${finalLink}`
      : `شكراً لشرائك "${params.productTitle}" (${params.amount} ${params.currency}). تم تأكيد طلبك بنجاح.`;
    const buyerPhone = params.buyerPhone;
    await runInBackground(() => sendWhatsAppMessage({ to: buyerPhone, text: msg }));
  }

  outboxTasks.push(
    enqueueWebhookEvent({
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
    }).catch((err) => console.error("Webhook order.completed failed:", err))
  );

  if (params.affiliateCode) {
    const refCode = params.affiliateCode;
    await runInBackground(() =>
      recordAffiliateConversionIfAttributed({
        orderId: params.orderId,
        creatorId: params.creatorId,
        grossAmount: params.amount,
        currency: params.currency,
        refCode,
        buyerEmail: params.buyerEmail,
      })
    );
  }

  await Promise.allSettled(outboxTasks);

  return { coursePortalUrl, bundleDeliverables };
}

/** Records sales counter, coupon usage, and creator ledger credit inside checkout transaction. */
export async function applyImmediateOrderPaidEffectsTx(params: {
  tx: Prisma.TransactionClient;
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
    await incrementProductSalesAtomicTx({
      tx,
      productId: params.productId,
      stockLimit: params.stockLimit,
    });
  }
  if (params.appliedCouponCode) {
    await incrementCreatorCouponAtomicTx({
      tx,
      creatorId: params.creatorId,
      couponCode: params.appliedCouponCode,
      throwOnExhausted: true,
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
