import { NextRequest, NextResponse } from "next/server";
import {
  deleteSubscriberAsAdmin,
  dispatchAdminNewsletterBroadcast,
  listAdminNewsletterOverview,
  requireAdminSession,
  toggleSubscriberStatusAsAdmin,
} from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(req: NextRequest) {
  const t = getAdminApiCopy(resolveApiLocale(req));
  try {
    const guard = await requireAdminSession(req);
    if (!guard.authorized) return guard.response;

    const url = req?.url ? new URL(req.url) : null;
    const data = await listAdminNewsletterOverview(
      Number(url?.searchParams.get("page") || 1),
      Number(url?.searchParams.get("limit") || 50)
    );
    return NextResponse.json({ success: true, ...data });
  } catch (error) {
    return safeApiErrorResponse(error, t.newsletterFetchErr, 500, "Admin newsletter GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const guard = await requireAdminSession(req);
    if (!guard.authorized) return guard.response;
    const limited = await enforceRateLimitAsync(req, "admin_newsletter", { maxAttempts: 15, windowMs: 60 * 1000 }, guard.user.id);
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const { action } = body;

    if (action === "broadcast") {
      const { subject, content, targetAudience = "ALL_SUBSCRIBERS", resumeBroadcastId } = body;
      if (!subject || !String(subject).trim() || !content || !String(content).trim()) {
        return NextResponse.json({ success: false, error: t.campaignFieldsReq }, { status: 400 });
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
      if (!body.subscriberId) return NextResponse.json({ success: false, error: t.subscriberIdReq }, { status: 400 });
      await deleteSubscriberAsAdmin(body.subscriberId);
      return NextResponse.json({ success: true, message: t.subscriberDeleted });
    }

    if (action === "toggle-status") {
      if (!body.subscriberId) return NextResponse.json({ success: false, error: t.subscriberIdReq }, { status: 400 });
      const { nextStatus, subscriber } = await toggleSubscriberStatusAsAdmin(body.subscriberId, body.currentStatus);
      return NextResponse.json({
        success: true,
        message: t.subscriberStatusUpdated(nextStatus === "ACTIVE" ? t.subscriberActiveStatus : t.subscriberUnsubStatus),
        subscriber,
      });
    }

    return NextResponse.json({ success: false, error: t.invalidAdminAction }, { status: 400 });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin newsletter POST error");
  }
}
