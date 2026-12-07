import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { getMailerStrings, resolveMailLocale, wrapMailCard } from "@/shared/i18n/utils/mailer-i18n";

/** Lists recent PENDING non-sandbox orders eligible for abandoned checkout recovery. */
export async function listRecoverablePendingOrders(creatorId: string) {
  const minAge = new Date(Date.now() - 30 * 60 * 1000);
  const maxAge = new Date(Date.now() - 72 * 60 * 60 * 1000);

  return prisma.digitalOrder.findMany({
    where: {
      creatorId,
      status: "PENDING",
      isSandbox: false,
      parentOrderId: null,
      recoverySentAt: null,
      createdAt: { lte: minAge, gte: maxAge },
    },
    include: { product: { select: { title: true, creatorId: true } } },
    orderBy: { createdAt: "desc" },
    take: 25,
  });
}

const RECOVERY_DEADLINE_MS = 8000;

/** Dispatches one-time recovery email (and WhatsApp if enabled) for abandoned PENDING orders. */
export async function processAbandonedCheckoutsRecovery(params: {
  creatorId: string;
  creatorUsername: string;
  whatsappEnabled?: boolean;
  deadlineAt?: number;
  locale?: Locale | string | null;
}) {
  const deadlineAt = params.deadlineAt ?? Date.now() + RECOVERY_DEADLINE_MS;
  const pendingOrders = await listRecoverablePendingOrders(params.creatorId);
  const baseUrl = (process.env.NEXTAUTH_URL || "https://anlinks.dev").replace(/\/$/, "");
  const storeUrl = `${baseUrl}/${encodeURIComponent(params.creatorUsername)}`;
  const mailLocale = resolveMailLocale(params.locale);

  let sentCount = 0;

  for (const order of pendingOrders) {
    if (Date.now() >= deadlineAt) break;

    const claim = await prisma.digitalOrder.updateMany({
      where: { id: order.id, recoverySentAt: null },
      data: { recoverySentAt: new Date() },
    });
    if (claim.count === 0) continue;

    const orderLocale = resolveMailLocale(
      (order as { preferredLocale?: string | null }).preferredLocale || mailLocale
    );
    const orderCopy = getMailerStrings(orderLocale);
    const title = order.product?.title || orderCopy.recoveryFallbackTitle;
    const html = wrapMailCard({
      locale: orderLocale,
      title: orderCopy.recoveryTitle,
      bodyHtml: `<p>${orderCopy.recoveryBody(title, String(order.amount), order.currency)}</p>`,
      ctaUrl: storeUrl,
      ctaLabel: orderCopy.recoveryCta,
    });

    try {
      const emailRes = await sendTransactionalEmail({
        to: order.buyerEmail,
        subject: orderCopy.recoverySubject(title),
        html,
      });
      if (emailRes && emailRes.sent === false) {
        throw new Error(emailRes.error || "RECOVERY_EMAIL_SEND_FAILED");
      }

      if (params.whatsappEnabled && order.buyerPhone) {
        void sendWhatsAppMessage({
          to: order.buyerPhone,
          text: orderCopy.recoveryWa(title, String(order.amount), order.currency, storeUrl),
        }).catch(() => {});
      }

      sentCount += 1;
    } catch (err) {
      console.error("Failed abandoned checkout recovery for order:", order.id, err);
      await prisma.digitalOrder
        .updateMany({
          where: { id: order.id },
          data: { recoverySentAt: null },
        })
        .catch((revertErr) => console.error("Failed recovery claim revert:", order.id, revertErr));
    }
  }

  return { eligibleCount: pendingOrders.length, sentCount };
}
