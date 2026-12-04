import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Lists recent PENDING non-sandbox orders eligible for abandoned checkout recovery. */
export async function listRecoverablePendingOrders(creatorId: string) {
  const minAge = new Date(Date.now() - 30 * 60 * 1000);
  const maxAge = new Date(Date.now() - 72 * 60 * 60 * 1000);

  return prisma.digitalOrder.findMany({
    where: {
      creatorId,
      status: "PENDING",
      isSandbox: false,
      recoverySentAt: null,
      createdAt: { lte: minAge, gte: maxAge },
    },
    include: { product: { select: { title: true, creatorId: true } } },
    orderBy: { createdAt: "desc" },
    take: 25,
  });
}

/** Dispatches one-time recovery email (and WhatsApp if enabled) for abandoned PENDING orders. */
export async function processAbandonedCheckoutsRecovery(params: {
  creatorId: string;
  creatorUsername: string;
  whatsappEnabled?: boolean;
}) {
  const pendingOrders = await listRecoverablePendingOrders(params.creatorId);
  const baseUrl = (process.env.NEXTAUTH_URL || "https://anlinks.dev").replace(/\/$/, "");
  const storeUrl = `${baseUrl}/${encodeURIComponent(params.creatorUsername)}`;

  let sentCount = 0;

  for (const order of pendingOrders) {
    const title = order.product?.title || "منتج رقمي";
    const safeTitle = escapeHtml(title);
    const html = `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
        <h2 style="color: #4edea3;">أكمل طلبك الآن ✨</h2>
        <p>لاحظنا أنك بدأت طلب <strong>${safeTitle}</strong> بقيمة <strong>${order.amount} ${escapeHtml(order.currency)}</strong> ولم يكتمل الدفع بعد.</p>
        <p><a href="${escapeHtml(storeUrl)}" style="display: inline-block; background: #4edea3; color: #052e16; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">العودة لإتمام الطلب</a></p>
      </div>
    `;

    try {
      await sendTransactionalEmail({
        to: order.buyerEmail,
        subject: `تذكير لإتمام طلبك: ${title}`,
        html,
      });

      if (params.whatsappEnabled && order.buyerPhone) {
        void sendWhatsAppMessage({
          to: order.buyerPhone,
          text: `مرحباً! لاحظنا أن طلبك "${title}" (${order.amount} ${order.currency}) لم يكتمل بعد. يمكنك إكماله عبر: ${storeUrl}`,
        }).catch(() => {});
      }

      await prisma.digitalOrder.update({
        where: { id: order.id },
        data: { recoverySentAt: new Date() },
      });

      sentCount += 1;
    } catch (err) {
      console.error("Failed abandoned checkout recovery for order:", order.id, err);
    }
  }

  return { eligibleCount: pendingOrders.length, sentCount };
}
