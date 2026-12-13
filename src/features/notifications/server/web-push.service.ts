import { prisma } from "@/shared/db";
import { sendSignedWebPush } from "./vapid-push-sender";
import { validateWebhookUrl } from "@/shared/server";

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface RegisterPushInput {
  userId: string;
  endpoint: string;
  keys: PushSubscriptionKeys;
  userAgent?: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  tag?: string;
}

export async function registerPushSubscription(input: RegisterPushInput) {
  if (!input.endpoint || !input.keys?.p256dh || !input.keys?.auth) {
    throw new Error("بيانات اشتراك الإشعارات غير مكتملة");
  }
  const cleanEndpoint = input.endpoint.trim();
  if (!cleanEndpoint.startsWith("https://") || !validateWebhookUrl(cleanEndpoint)) {
    throw new Error("رابط اشتراك الإشعارات غير صالح أو غير آمن");
  }

  return prisma.webPushSubscription.upsert({
    where: { endpoint: cleanEndpoint },
    create: {
      userId: input.userId,
      endpoint: cleanEndpoint,
      p256dhKey: input.keys.p256dh,
      authKey: input.keys.auth,
      userAgent: input.userAgent || null,
    },
    update: {
      userId: input.userId,
      p256dhKey: input.keys.p256dh,
      authKey: input.keys.auth,
      userAgent: input.userAgent || null,
      updatedAt: new Date(),
    },
  });
}

export async function removePushSubscription(endpoint: string, userId?: string) {
  return prisma.webPushSubscription.deleteMany({
    where: {
      endpoint,
      ...(userId ? { userId } : {}),
    },
  });
}

export async function dispatchWebPushNotification(
  userId: string,
  payload: WebPushPayload
): Promise<{ configured: boolean; sent: number; pruned: number; failed: number }> {
  const vapidPublicKey =
    process.env.VAPID_PUBLIC_KEY?.trim() || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const vapidSubject = process.env.VAPID_SUBJECT?.trim() || "mailto:support@anlinks.dev";

  if (!vapidPublicKey || !vapidPrivateKey) {
    return { configured: false, sent: 0, pruned: 0, failed: 0 };
  }

  const subscriptions = await prisma.webPushSubscription.findMany({
    where: { userId },
  });

  if (subscriptions.length === 0) {
    return { configured: true, sent: 0, pruned: 0, failed: 0 };
  }

  let sent = 0;
  let pruned = 0;
  let failed = 0;

  for (const sub of subscriptions) {
    if (!sub.p256dhKey || !sub.authKey) {
      failed++;
      continue;
    }
    try {
      const res = await sendSignedWebPush(
        { endpoint: sub.endpoint, p256dhKey: sub.p256dhKey, authKey: sub.authKey },
        JSON.stringify(payload),
        { publicKey: vapidPublicKey, privateKey: vapidPrivateKey, subject: vapidSubject }
      );
      if (res.status === 404 || res.status === 410) {
        await prisma.webPushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        pruned++;
      } else if (res.ok) {
        sent++;
      } else {
        failed++;
      }
    } catch (err: unknown) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await prisma.webPushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        pruned++;
      } else {
        failed++;
      }
    }
  }

  return { configured: true, sent, pruned, failed };
}

export async function notifyNewSale(
  userId: string,
  data: { productTitle: string; amount: number; orderId: string }
) {
  return dispatchWebPushNotification(userId, {
    title: "🎉 مبيعة جديدة في متجرك!",
    body: `تم شراء "${data.productTitle}" بنجاح بقيمة ${data.amount} ر.س`,
    url: `/dashboard/orders`,
    tag: `order-${data.orderId}`,
  });
}

export async function notifyNewBooking(
  userId: string,
  data: { clientName: string; serviceTitle: string; bookingId: string }
) {
  return dispatchWebPushNotification(userId, {
    title: "📅 حجز استشارة جديد!",
    body: `حجز جديد من ${data.clientName} لخدمة "${data.serviceTitle}"`,
    url: `/dashboard/bookings`,
    tag: `booking-${data.bookingId}`,
  });
}

export async function notifyNewAffiliateCommission(
  affiliateUserId: string,
  data: { amount: number; linkCode: string }
) {
  return dispatchWebPushNotification(affiliateUserId, {
    title: "💰 عمولة تسويق جديدة!",
    body: `ربحت ${data.amount} ر.س عبر رابط الإحالة (${data.linkCode})`,
    url: `/dashboard/affiliate`,
    tag: `affiliate-${data.linkCode}-${Date.now()}`,
  });
}

/** Count registered WebPush endpoints belonging to a user. */
export async function getUserPushSubscriptionCount(userId: string): Promise<number> {
  return prisma.webPushSubscription.count({ where: { userId } });
}
