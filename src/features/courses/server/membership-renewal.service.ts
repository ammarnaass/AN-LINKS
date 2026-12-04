import { prisma } from "@/shared/db";
import { sendTransactionalEmail } from "@/shared/lib/mailer";

/** Sends 3-day expiration reminders for active memberships and suspends expired ones. */
export async function processMembershipLifecycle() {
  const now = new Date();
  const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const expiring = await prisma.courseEnrollment.findMany({
    where: {
      status: "ACTIVE",
      renewalReminderSentAt: null,
      expiresAt: { gt: now, lte: inThreeDays },
    },
    include: {
      product: { select: { title: true, price: true, currency: true, creatorId: true } },
    },
    take: 50,
  });

  let remindersSent = 0;
  for (const enr of expiring) {
    try {
      const courseTitle = enr.product?.title || "العضوية الشهرية";
      const expiryLabel = enr.expiresAt ? enr.expiresAt.toLocaleDateString("ar-SA") : "";
      await sendTransactionalEmail({
        to: enr.buyerEmail,
        subject: `تذكير: عضويتك في "${courseTitle}" تنتهي قريباً`,
        html: `
          <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
            <h2 style="color: #4edea3;">تنبيه تجديد العضوية ⏳</h2>
            <p>تنتهي صلاحية وصولك إلى <strong>${courseTitle}</strong> بتاريخ <strong>${expiryLabel}</strong>.</p>
            <p>يمكنك إعادة التجديد من صفحة صانع المحتوى للحفاظ على وصولك دون انقطاع (+30 يوماً تضاف لرصيدك الحالي).</p>
          </div>
        `,
      });
      await prisma.courseEnrollment.update({
        where: { id: enr.id },
        data: { renewalReminderSentAt: now },
      });
      remindersSent += 1;
    } catch (err) {
      console.error("Failed membership reminder for:", enr.id, err);
    }
  }

  const suspended = await prisma.courseEnrollment.updateMany({
    where: {
      status: "ACTIVE",
      expiresAt: { lte: now },
    },
    data: { status: "EXPIRED" },
  });

  return {
    remindersSent,
    expiredSuspended: suspended.count,
  };
}
