import { enqueueWebhookEvent } from "@/features/webhooks/server";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server";
import { notifyNewSale, sendWhatsAppMessage } from "@/features/notifications/server";
import { upsertAudienceCustomer } from "@/features/crm/server";
import { runInBackground } from "@/shared/lib/background-task";
import { getMailerStrings, resolveMailLocale } from "@/shared/i18n/utils/mailer-i18n";
import type { CompletedOrderFulfillmentParams } from "./checkout-fulfillment.service";

export async function dispatchPaidOrderNotifications(
  params: CompletedOrderFulfillmentParams,
  coursePortalUrl: string | null,
  outboxTasks: Promise<unknown>[]
) {
  await runInBackground(() =>
    upsertAudienceCustomer({
      creatorId: params.creatorId,
      email: params.buyerEmail,
      phone: params.buyerPhone,
      tag: params.productType === "COURSE" || params.productType === "MEMBERSHIP" ? "طالب-دورة" : "مشتري-منتج",
      orderAmount: params.isSandbox ? 0 : params.amount,
      currency: params.currency,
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
    const waCopy = getMailerStrings(resolveMailLocale(params.locale));
    const finalLink = coursePortalUrl || params.deliveryUrl || "";
    const msg = finalLink
      ? waCopy.orderWaWithUrl(params.productTitle, finalLink)
      : waCopy.orderWaPaid(params.productTitle, params.amount, params.currency);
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

  if (params.affiliateCode && !params.isSandbox && params.amount > 0) {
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
}
