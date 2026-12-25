import type { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";
import { dispatchAdminNewsletterBroadcast } from "./admin-newsletter-broadcast.helper";
import {
  deleteSubscriberAsAdmin,
  toggleSubscriberStatusAsAdmin,
} from "./admin-newsletter-api.service";

type AdminApiCopy = ReturnType<typeof getAdminApiCopy>;

export interface AdminNewsletterActionOutcome {
  status: number;
  payload: unknown;
}

/** Dispatch an admin newsletter action (broadcast, delete subscriber, toggle status). */
export async function handleAdminNewsletterAction(params: {
  adminUserId: string;
  body: Record<string, unknown>;
  t: AdminApiCopy;
}): Promise<AdminNewsletterActionOutcome> {
  const { adminUserId, body, t } = params;
  const { action } = body;

  if (action === "broadcast") {
    const { subject, content, targetAudience = "ALL_SUBSCRIBERS", resumeBroadcastId } = body;
    if (!subject || !String(subject).trim() || !content || !String(content).trim()) {
      return { status: 400, payload: { success: false, error: t.campaignFieldsReq } };
    }
    const result = await dispatchAdminNewsletterBroadcast({
      adminUserId,
      subject: String(subject),
      content: String(content),
      targetAudience: typeof targetAudience === "string" ? targetAudience : "ALL_SUBSCRIBERS",
      resumeBroadcastId: typeof resumeBroadcastId === "string" ? resumeBroadcastId : undefined,
    });
    return { status: result.status, payload: result.body };
  }

  if (action === "delete-subscriber") {
    if (!body.subscriberId) {
      return { status: 400, payload: { success: false, error: t.subscriberIdReq } };
    }
    await deleteSubscriberAsAdmin(body.subscriberId as string);
    return { status: 200, payload: { success: true, message: t.subscriberDeleted } };
  }

  if (action === "toggle-status") {
    if (!body.subscriberId) {
      return { status: 400, payload: { success: false, error: t.subscriberIdReq } };
    }
    const { nextStatus, subscriber } = await toggleSubscriberStatusAsAdmin(
      body.subscriberId as string,
      body.currentStatus as string
    );
    return {
      status: 200,
      payload: {
        success: true,
        message: t.subscriberStatusUpdated(
          nextStatus === "ACTIVE" ? t.subscriberActiveStatus : t.subscriberUnsubStatus
        ),
        subscriber,
      },
    };
  }

  return { status: 400, payload: { success: false, error: t.invalidAdminAction } };
}
