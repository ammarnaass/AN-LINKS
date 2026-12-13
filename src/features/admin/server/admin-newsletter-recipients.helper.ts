import { prisma } from "@/shared/db";
import { createUnsubscribeSignature, escapeHtml } from "@/shared/lib/html-escape";

export const BROADCAST_BATCH_SIZE = 20;

/** Fetch one alphabetical keyset page of active newsletter recipients or opted-in users. */
export async function fetchBroadcastRecipientPage(
  audience: string,
  cursorEmail: string | null
): Promise<Array<{ email: string }>> {
  if (audience === "ALL_USERS") {
    return prisma.user.findMany({
      where: {
        isSuspended: false,
        newsletterOptOut: false,
        ...(cursorEmail ? { email: { gt: cursorEmail } } : {}),
      },
      orderBy: { email: "asc" },
      take: BROADCAST_BATCH_SIZE,
      select: { email: true },
    });
  }
  return prisma.creatorSubscriber.findMany({
    where: {
      status: "ACTIVE",
      ...(cursorEmail ? { email: { gt: cursorEmail } } : {}),
    },
    orderBy: { email: "asc" },
    take: BROADCAST_BATCH_SIZE,
    select: { email: true },
  });
}

/** Count active broadcast recipients for accurate progress totals across partial batches. */
export async function countBroadcastAudienceRecipients(audience: string): Promise<number | null> {
  if (audience === "ALL_USERS") {
    if (typeof prisma.user?.count !== "function") return null;
    const count = await prisma.user.count({ where: { isSuspended: false, newsletterOptOut: false } });
    return typeof count === "number" ? count : null;
  }
  if (typeof prisma.creatorSubscriber?.count !== "function") return null;
  const count = await prisma.creatorSubscriber.count({ where: { status: "ACTIVE" } });
  return typeof count === "number" ? count : null;
}

/** Render branded RTL broadcast email HTML + plain unsubscribe URL for a recipient. */
export function buildAdminBroadcastEmailContent(params: {
  cleanSubject: string;
  bodyHtml: string;
  recipientEmail: string;
  baseUrl: string;
}) {
  const sig = createUnsubscribeSignature("platform", params.recipientEmail);
  const unsubUrl = `${params.baseUrl}/api/newsletter/unsubscribe?email=${encodeURIComponent(params.recipientEmail)}&sig=${encodeURIComponent(sig)}`;
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:28px;background:#0f172a;color:#f8fafc;border-radius:16px;"><h2 style="color:#4edea3;margin-top:0;">${escapeHtml(params.cleanSubject)}</h2>${params.bodyHtml}<hr style="border-color:#1e293b;margin:24px 0;"/><p style="font-size:11px;color:#64748b;">رسالة من منصة AN LINKS. <a href="${unsubUrl}" style="color:#4edea3;">إلغاء الاشتراك</a></p></div>`;
  return { unsubUrl, html };
}
