import { prisma } from "@/shared/db";
export { getActiveSubscription } from "@/shared/server";

export async function cancelSubscriptionAtPeriodEnd(userId: string) {
  const sub = await prisma.userSubscription.findUnique({ where: { userId } });
  const isPeriodValid = Boolean(
    sub &&
      (sub.billingCycle === "LIFETIME" ||
        !sub.currentPeriodEnd ||
        new Date(sub.currentPeriodEnd).getTime() > Date.now())
  );
  if (!sub || (sub.status !== "ACTIVE" && sub.status !== "TRIAL") || !isPeriodValid) {
    throw new Error("لا يوجد اشتراك نشط قابل للإلغاء");
  }
  if (sub.billingCycle === "LIFETIME") {
    throw new Error("الاشتراك الدائم لا يحتاج إلى إلغاء تجديد");
  }
  if (sub.cancelAtPeriodEnd) {
    throw new Error("تم جدولة إلغاء التجديد التلقائي مسبقاً");
  }

  return prisma.userSubscription.update({
    where: { userId },
    data: { cancelAtPeriodEnd: true },
  });
}

export async function getUserInvoices(userId: string, limit = 10) {
  return prisma.financialInvoice.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
