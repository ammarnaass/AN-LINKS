import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { prisma } from "@/shared/db";
import { dispatchAdminNewsletterBroadcast } from "@/features/admin/server/admin-newsletter-broadcast.helper";

export async function GET(req: NextRequest) {
  try {
    const guard = await requireAdminSession();
    if (!guard.authorized) return guard.response;

    const url = req?.url ? new URL(req.url) : null;
    const rawPage = Number(url?.searchParams.get("page") || 1);
    const rawLimit = Number(url?.searchParams.get("limit") || 50);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(200, Math.floor(rawLimit)) : 50;
    const skip = (page - 1) * limit;

    const [totalSubscribers, activeSubscribers, totalBroadcasts, sentBroadcasts, subscribers, broadcasts] =
      await Promise.all([
        prisma.creatorSubscriber.count(),
        prisma.creatorSubscriber.count({ where: { status: "ACTIVE" } }),
        prisma.newsletterBroadcast.count(),
        prisma.newsletterBroadcast.count({ where: { status: "SENT" } }),
        prisma.creatorSubscriber.findMany({
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
        }),
        prisma.newsletterBroadcast.findMany({
          take: 20,
          orderBy: { createdAt: "desc" },
        }),
      ]);

    const deliveryRate =
      totalBroadcasts > 0 ? Math.round((sentBroadcasts / totalBroadcasts) * 100) : 100;

    return NextResponse.json({
      success: true,
      stats: {
        totalSubscribers,
        activeSubscribers,
        totalBroadcasts,
        deliveryRate,
      },
      pagination: {
        page,
        limit,
        totalSubscribers,
        hasMore: skip + subscribers.length < totalSubscribers,
      },
      subscribers,
      broadcasts,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "فشل جلب بيانات النشرة البريدية للمنصة";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  try {
    const guard = await requireAdminSession();
    if (!guard.authorized) return guard.response;
    const limited = await enforceRateLimitAsync(
      req,
      "admin_newsletter",
      { maxAttempts: 15, windowMs: 60 * 1000 },
      guard.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const { action } = body;

    if (action === "broadcast") {
      const { subject, content, targetAudience = "ALL_SUBSCRIBERS", resumeBroadcastId } = body;
      if (!subject || !String(subject).trim() || !content || !String(content).trim()) {
        return NextResponse.json(
          { success: false, error: "عنوان الحملة ومحتواها مطلوبان" },
          { status: 400 }
        );
      }

      const result = await dispatchAdminNewsletterBroadcast({
        adminUserId: guard.user.id,
        subject: String(subject),
        content: String(content),
        targetAudience: typeof targetAudience === "string" ? targetAudience : "ALL_SUBSCRIBERS",
        resumeBroadcastId: typeof resumeBroadcastId === "string" ? resumeBroadcastId : undefined,
      });

      return NextResponse.json(result.body, { status: result.status });
    }

    if (action === "delete-subscriber") {
      const { subscriberId } = body;
      if (!subscriberId) {
        return NextResponse.json(
          { success: false, error: "معرّف المشترك مطلوب" },
          { status: 400 }
        );
      }

      await prisma.creatorSubscriber.delete({
        where: { id: subscriberId },
      });

      return NextResponse.json({
        success: true,
        message: "تم حذف المشترك من المنظومة بنجاح",
      });
    }

    if (action === "toggle-status") {
      const { subscriberId, currentStatus } = body;
      if (!subscriberId) {
        return NextResponse.json(
          { success: false, error: "معرّف المشترك مطلوب" },
          { status: 400 }
        );
      }

      const nextStatus = currentStatus === "ACTIVE" ? "UNSUBSCRIBED" : "ACTIVE";
      const updated = await prisma.creatorSubscriber.update({
        where: { id: subscriberId },
        data: { status: nextStatus },
      });

      return NextResponse.json({
        success: true,
        message: `تم تحديث حالة المشترك إلى ${nextStatus === "ACTIVE" ? "نشط" : "ملغى"}`,
        subscriber: updated,
      });
    }

    return NextResponse.json(
      { success: false, error: "الإجراء المطلوب غير صالح" },
      { status: 400 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "فشل تنفيذ العملية الإدارية";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
