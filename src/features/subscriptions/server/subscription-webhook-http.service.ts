import { findPaymentGatewayByCode, verifyGatewayWebhookAuth } from "@/features/payments/server";
import { processSubscriptionWebhookEvent } from "./subscription-webhook-exec.helper";

const AUTH_PROOF_HEADERS = [
  "stripe-signature",
  "x-signature",
  "x-webhook-secret",
  "x-moyasar-signature",
  "x-tap-signature",
  "x-tabby-signature",
  "x-webhook-signature",
  "hashstring",
  "signature",
  "authorization",
] as const;

export interface SubscriptionWebhookOutcome {
  status: number;
  payload: unknown;
}

/** Validate a subscription webhook request body/signature and process the event. */
export async function processSubscriptionWebhookRequest(params: {
  gateway: string;
  rawBody: string;
  headers: Headers;
  tamaraToken: string | null;
}): Promise<SubscriptionWebhookOutcome> {
  const { gateway, rawBody, headers, tamaraToken } = params;
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { status: 400, payload: { success: false, error: "Invalid JSON payload" } };
  }

  const paymentGateway = await findPaymentGatewayByCode(gateway);
  if (process.env.NODE_ENV !== "test" && !paymentGateway?.webhookSecret) {
    return { status: 401, payload: { success: false, error: "Gateway webhook secret not configured" } };
  }

  if (paymentGateway?.webhookSecret) {
    const hasAnyAuthProof = Boolean(
      AUTH_PROOF_HEADERS.some((h) => headers.get(h)) ||
        tamaraToken ||
        typeof payload?.secret_token === "string"
    );
    if (!hasAnyAuthProof) {
      return { status: 401, payload: { success: false, error: "Missing webhook signature or token" } };
    }

    const ok = verifyGatewayWebhookAuth({
      gatewayCode: gateway,
      webhookSecret: paymentGateway.webhookSecret,
      rawBody,
      payload,
      headers,
      queryToken: tamaraToken,
    });
    if (!ok) {
      return { status: 401, payload: { success: false, error: "Invalid signature: verification failed" } };
    }
  }

  const result = await processSubscriptionWebhookEvent({
    gateway,
    secretKeyEncrypted: paymentGateway?.secretKeyEncrypted,
    payload,
  });
  return { status: result.status, payload: result.body };
}
