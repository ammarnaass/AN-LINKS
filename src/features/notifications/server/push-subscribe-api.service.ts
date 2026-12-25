import type { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";
import { assertSafeWebhookUrl } from "@/features/webhooks/server";
import { registerPushSubscription } from "./web-push.service";

type StudioApiCopy = ReturnType<typeof getStudioApiCopy>;

export interface PushSubscribeOutcome {
  status: number;
  payload: unknown;
}

/** Validate and register a web push subscription payload for a signed-in user. */
export async function registerPushSubscriptionForRequest(params: {
  userId: string;
  body: unknown;
  userAgent: string | undefined;
  t: StudioApiCopy;
}): Promise<PushSubscribeOutcome> {
  const { userId, body, userAgent, t } = params;
  if (!body || typeof body !== "object") {
    return { status: 400, payload: { success: false, error: t.invalidPayload } };
  }
  const payload = body as { endpoint?: unknown; keys?: unknown };
  if (!payload.endpoint || !payload.keys) {
    return { status: 400, payload: { success: false, error: t.pushSubIncomplete } };
  }

  const endpoint = typeof payload.endpoint === "string" ? payload.endpoint.trim() : "";
  if (!endpoint.startsWith("https://")) {
    return { status: 400, payload: { success: false, error: t.pushHttpsReq } };
  }
  const ssrfCheck = await assertSafeWebhookUrl(endpoint);
  if (!ssrfCheck.ok) {
    return {
      status: 400,
      payload: { success: false, error: ssrfCheck.error || t.pushBlocked },
    };
  }

  const sub = await registerPushSubscription({
    userId,
    endpoint,
    keys: payload.keys as { p256dh: string; auth: string },
    userAgent,
  });
  return { status: 200, payload: { success: true, subscriptionId: sub.id } };
}
