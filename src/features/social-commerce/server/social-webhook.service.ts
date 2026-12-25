import type { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";
import { dispatchAutoDmEvent } from "./social-autodm.service";
import { normalizeSocialWebhookPlatform, safeTimingEqual, verifySocialWebhookSignature } from "./social-webhook-signature.helper";
import type { SocialPlatform } from "../types/social-autodm.types";

type AuthApiCopy = ReturnType<typeof getAuthApiCopy>;

interface SocialWebhookBody {
  userId?: unknown;
  creatorUserId?: unknown;
  commentText?: unknown;
  commenterHandle?: unknown;
  entry?: Array<{
    id?: unknown;
    changes?: Array<{ value?: { text?: unknown; message?: unknown; from?: { username?: unknown; id?: unknown } } }>;
  }>;
}

export type MetaVerificationResult =
  | { kind: "text"; status: number; text: string }
  | { kind: "json"; status: number; error: string };

const MAX_COMMENT_TEXT_LENGTH = 1000;
const MAX_COMMENTER_HANDLE_LENGTH = 100;

/** Handles Meta GET verification challenge or returns null when not a subscribe verification request. */
export function verifyMetaWebhookSubscription(params: URLSearchParams): MetaVerificationResult | null {
  const mode = params.get("hub.mode");
  if (mode !== "subscribe") return null;
  const token = params.get("hub.verify_token");
  const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
  const challenge = params.get("hub.challenge");
  if (!verifyToken) {
    return { kind: "json", status: 503, error: "Webhook verify token not configured" };
  }
  if (token && safeTimingEqual(token, verifyToken)) {
    return { kind: "text", status: 200, text: challenge || "ok" };
  }
  return { kind: "json", status: 403, error: "Invalid verify token" };
}

function extractSocialWebhookEvent(body: SocialWebhookBody) {
  let userId = body.userId;
  let commentText = body.commentText;
  let commenterHandle = body.commenterHandle;

  if (!commentText && Array.isArray(body?.entry)) {
    const change = body.entry[0]?.changes?.[0]?.value;
    commentText = change?.text || change?.message || "";
    commenterHandle = change?.from?.username || change?.from?.id || "unknown";
    userId = body.creatorUserId || body.entry[0]?.id;
  }

  if (
    typeof userId !== "string" ||
    !userId.trim() ||
    typeof commentText !== "string" ||
    !commentText.trim() ||
    typeof commenterHandle !== "string" ||
    !commenterHandle.trim()
  ) {
    return null;
  }
  return { userId, commentText, commenterHandle };
}

function parseWebhookBody(rawBody: string): { ok: true; body: SocialWebhookBody } | { ok: false } {
  try {
    return { ok: true, body: JSON.parse(rawBody) as SocialWebhookBody };
  } catch {
    return { ok: false };
  }
}

export interface SocialWebhookOutcome {
  status: number;
  payload: unknown;
}

/** Verifies and dispatches an incoming social commerce webhook event. */
export async function processSocialWebhookEvent(params: {
  rawPlatform: string;
  rawBody: string;
  headers: Headers;
  t: AuthApiCopy;
}): Promise<SocialWebhookOutcome> {
  const { rawPlatform, rawBody, headers, t } = params;
  const platform: SocialPlatform | null = normalizeSocialWebhookPlatform(rawPlatform);
  if (!platform) {
    return { status: 400, payload: { success: false, error: t.webhookUnsupportedPlatform } };
  }
  if (!verifySocialWebhookSignature(rawBody, headers)) {
    return { status: 401, payload: { success: false, error: t.webhookInvalidSig } };
  }
  const parsed = parseWebhookBody(rawBody);
  if (!parsed.ok) {
    return { status: 400, payload: { success: false, error: t.webhookInvalidJson } };
  }
  const event = extractSocialWebhookEvent(parsed.body);
  if (!event) {
    return { status: 400, payload: { success: false, error: t.webhookIncompleteEvent } };
  }

  const baseUrl = (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://anlinks.dev").replace(/\/$/, "");
  const result = await dispatchAutoDmEvent({
    userId: event.userId.trim(),
    platform,
    commentText: event.commentText.slice(0, MAX_COMMENT_TEXT_LENGTH),
    commenterHandle: event.commenterHandle.slice(0, MAX_COMMENTER_HANDLE_LENGTH),
    baseUrl,
  });
  return { status: 200, payload: { success: true, result } };
}
