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
}) {
  const deadlineAt = params.deadlineAt ?? Date.now() + RECOVERY_DEADLINE_MS;
  const pendingOrders = await listRecoverablePendingOrders(params.creatorId);
  const baseUrl = (process.env.NEXTAUTH_URL || "https://anlinks.dev").replace(/\/$/, "");
  const storeUrl = `${baseUrl}/${encodeURIComponent(params.creatorUsername)}`;

  let sentCount = 0;

  for (const order of pendingOrders) {
    if (Date.now() >= deadlineAt) break;

    const claim = await prisma.digitalOrder.updateMany({
      where: { id: order.id, recoverySentAt: null },
      data: { recoverySentAt: new Date() },
    });
    if (claim.count === 0) continue;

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
      const emailRes = await sendTransactionalEmail({
        to: order.buyerEmail,
        subject: `تذكير لإتمام طلبك: ${title}`,
        html,
      });
      if (emailRes && emailRes.sent === false) {
        throw new Error(emailRes.error || "RECOVERY_EMAIL_SEND_FAILED");
      }

      if (params.whatsappEnabled && order.buyerPhone) {
        void sendWhatsAppMessage({
          to: order.buyerPhone,
          text: `مرحباً! لاحظنا أن طلبك "${title}" (${order.amount} ${order.currency}) لم يكتمل بعد. يمكنك إكماله عبر: ${storeUrl}`,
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
