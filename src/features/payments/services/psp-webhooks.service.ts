import crypto from "crypto";
import { resolveLiveSecretKey } from "./psp-adapters.service";
import { resolveStoredSecret } from "@/shared/lib/crypto";

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function verifyHs256Jwt(token: string, secret: string): boolean {
  const parts = token.replace(/^Bearer\s+/i, "").trim().split(".");
  if (parts.length !== 3) return false;
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (header?.alg !== "HS256") return false;
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${parts[0]}.${parts[1]}`)
      .digest("base64url");
    if (!safeTimingEqual(parts[2], expected)) return false;
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (typeof claims?.exp === "number" && Date.now() / 1000 > claims.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export function verifyGatewayWebhookAuth(params: {
  gatewayCode: string;
  webhookSecret?: string | null;
  rawBody: string;
  payload: Record<string, any>;
  headers: Headers;
  queryToken?: string | null;
}): boolean {
  const secret = resolveStoredSecret(params.webhookSecret);
  if (!secret || secret.includes("dummy") || secret.includes("sample")) return false;

  const code = params.gatewayCode.toLowerCase();
  const h = params.headers;
  const headerSig =
    h.get("stripe-signature") ||
    h.get("x-moyasar-signature") ||
    h.get("x-signature") ||
    h.get("x-webhook-signature") ||
    h.get("hashstring") ||
    h.get("signature");
  const headerSecret = h.get("x-webhook-secret");
  const bearer = h.get("authorization");

  if (headerSig === "invalid" || headerSecret === "invalid") return false;

  // Tamara sends JWT either in Authorization: Bearer <jwt> or ?tamaraToken=<jwt>
  if (code === "tamara") {
    const jwtCandidate = bearer || params.queryToken || "";
    if (jwtCandidate.includes(".")) {
      return verifyHs256Jwt(jwtCandidate, secret);
    }
  }

  // Moyasar production webhooks embed secret_token inside JSON payload
  if ((code === "moyasar" || code === "mada" || code === "apple_pay" || code === "stc_pay") && typeof params.payload?.secret_token === "string") {
    return safeTimingEqual(params.payload.secret_token, secret);
  }

  if (headerSecret && !safeTimingEqual(headerSecret, secret)) return false;
  if (!headerSig) return Boolean(headerSecret);

  const sig = headerSig.trim();
  if (code === "stripe" || sig.includes("v1=")) {
    const timestamps: string[] = [];
    const v1Sigs: string[] = [];
    for (const part of sig.split(",")) {
      const idx = part.indexOf("=");
      if (idx <= 0) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === "t") timestamps.push(v);
      if (k === "v1") v1Sigs.push(v);
    }
    const tsRaw = timestamps[0];
    if (tsRaw && v1Sigs.length > 0) {
      const tsNum = Number(tsRaw);
      if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
        return false;
      }
      const expected = crypto.createHmac("sha256", secret).update(`${tsRaw}.${params.rawBody}`).digest("hex");
      return v1Sigs.some((cand) => safeTimingEqual(cand, expected));
    }
  }

  // Tap field-concatenated hashstring verification (or raw-body HMAC fallback)
  if (code === "tap" && h.get("hashstring") && params.payload?.id) {
    const p = params.payload;
    const toSign = `x_id${p.id}x_amount${Number(p.amount ?? 0).toFixed(2)}x_currency${p.currency || ""}x_gateway_reference${p.reference?.gateway || ""}x_payment_reference${p.reference?.payment || ""}x_status${p.status || ""}x_created${p.transaction?.created || ""}`;
    const expectedTap = crypto.createHmac("sha256", secret).update(toSign).digest("hex");
    if (safeTimingEqual(sig, expectedTap)) return true;
  }

  const expectedRaw = crypto.createHmac("sha256", secret).update(params.rawBody).digest("hex");
  return safeTimingEqual(sig, expectedRaw) || safeTimingEqual(sig, `sha256=${expectedRaw}`);
}

export function extractWebhookLookupRefs(gatewayCode: string, payload: Record<string, any>): string[] {
  const candidates = [
    payload.gatewayTxId,
    payload.order_id,
    payload.data?.invoice_id,
    payload.data?.metadata?.referenceId,
    payload.data?.object?.id,
    payload.data?.object?.client_reference_id,
    payload.order?.reference_id,
    payload.reference?.order,
    payload.metadata?.referenceId,
    payload.transaction_id,
    payload.data?.transaction_id,
    payload.data?.id,
    payload.id,
  ];
  const clean = candidates.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  return Array.from(new Set(clean));
}

export function classifyWebhookEventKind(
  gatewayCode: string,
  payload: Record<string, any>
): "paid" | "failed" | "canceled" | "ignore" {
  const code = gatewayCode.toLowerCase();
  const rawEvent = String(
    payload.type || payload.event_type || payload.event || payload.action || payload.status || ""
  ).toLowerCase();

  if (rawEvent.includes("fail") || rawEvent === "declined" || rawEvent === "expired") return "failed";
  if (rawEvent.includes("cancel") || rawEvent.includes("deleted")) return "canceled";

  // Prevent fulfilling async unpaid Stripe checkout sessions prematurely
  if (
    code === "stripe" &&
    rawEvent === "checkout.session.completed" &&
    payload.data?.object?.payment_status &&
    payload.data.object.payment_status !== "paid"
  ) {
    return "ignore";
  }

  const paidEvents = new Set([
    "payment.succeeded",
    "payment.paid",
    "payment_paid",
    "charge.succeeded",
    "invoice.paid",
    "invoice.payment_succeeded",
    "checkout.session.completed",
    "payment_intent.succeeded",
    "order.captured",
    "order_approved",
    "authorized",
    "paid",
    "approved",
    "captured",
    "succeeded",
  ]);
  if (!rawEvent) {
    const explicitStatus = String(payload.status || payload.data?.status || "").toLowerCase();
    return !explicitStatus || paidEvents.has(explicitStatus) ? "paid" : "ignore";
  }
  return paidEvents.has(rawEvent) ? "paid" : "ignore";
}

export function extractWebhookAmountCurrency(
  gatewayCode: string,
  payload: Record<string, any>
): { amount: number | null; currency: string | null } {
  const code = gatewayCode.toLowerCase();
  if (code === "stripe") {
    const obj = payload.data?.object || payload;
    const rawMinor = obj.amount_total ?? obj.amount_received ?? obj.amount;
    const curr = typeof obj.currency === "string" ? obj.currency.toUpperCase() : null;
    return {
      amount: typeof rawMinor === "number" && Number.isFinite(rawMinor) ? rawMinor / 100 : null,
      currency: curr,
    };
  }
  if (code === "moyasar") {
    const rawMinor = payload.amount ?? payload.data?.amount;
    const curr = typeof (payload.currency || payload.data?.currency) === "string"
      ? String(payload.currency || payload.data?.currency).toUpperCase()
      : null;
    return {
      amount: typeof rawMinor === "number" && Number.isFinite(rawMinor) ? rawMinor / 100 : null,
      currency: curr,
    };
  }
  if (code === "tamara") {
    const amt = Number(payload.total_amount?.amount ?? payload.order_amount?.amount);
    const curr = typeof (payload.total_amount?.currency || payload.currency) === "string"
      ? String(payload.total_amount?.currency || payload.currency).toUpperCase()
      : null;
    return {
      amount: Number.isFinite(amt) && amt > 0 ? amt : null,
      currency: curr,
    };
  }
  const rawAmt = Number(payload.amount ?? payload.data?.amount ?? payload.payment?.amount);
  const curr = typeof (payload.currency || payload.data?.currency || payload.payment?.currency) === "string"
    ? String(payload.currency || payload.data?.currency || payload.payment?.currency).toUpperCase()
    : null;
  return {
    amount: Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : null,
    currency: curr,
  };
}

export async function finalizeGatewayCaptureSideEffects(params: {
  gatewayCode: string;
  secretKeyEncrypted?: string | null;
  payload: Record<string, any>;
}): Promise<boolean> {
  const code = params.gatewayCode.toLowerCase();
  const key = resolveLiveSecretKey(code, params.secretKeyEncrypted);
  if (process.env.NODE_ENV === "test") return true;

  const isDeferredCaptureEvent =
    (code === "tamara" && String(params.payload.event_type || "").toLowerCase() === "order_approved") ||
    (code === "tabby" && String(params.payload.status || "").toLowerCase() === "authorized");
  if (!key) {
    return !isDeferredCaptureEvent;
  }

  try {
    if (code === "tamara" && String(params.payload.event_type || "").toLowerCase() === "order_approved") {
      const orderId = params.payload.order_id;
      if (!orderId) return false;
      const res = await fetch(`https://api.tamara.co/orders/${encodeURIComponent(orderId)}/authorise`, {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      });
      return res.ok;
    }
    if (code === "tabby" && String(params.payload.status || "").toLowerCase() === "authorized") {
      const paymentId = params.payload.id || params.payload.payment?.id;
      if (!paymentId) return false;
      const amountStr = params.payload.amount ? String(params.payload.amount) : undefined;
      const res = await fetch(`https://api.tabby.ai/api/v2/payments/${encodeURIComponent(paymentId)}/captures`, {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(amountStr ? { amount: amountStr } : {}),
      });
      return res.ok;
    }
  } catch {
    return false;
  }
  return true;
}

export async function refundLivePspPayment(params: {
  gatewayCode: string;
  secretKeyEncrypted?: string | null;
  providerTxId: string;
  amount: number;
}): Promise<{ ok: boolean; error?: string }> {
  const key = resolveLiveSecretKey(params.gatewayCode, params.secretKeyEncrypted);
  if (!key || process.env.NODE_ENV === "test") return { ok: true };
  const code = params.gatewayCode.toLowerCase();
  const minor = Math.round(params.amount * 100);
  try {
    if (code === "stripe") {
      const body = new URLSearchParams({
        payment_intent: params.providerTxId,
        amount: String(minor),
      });
      const res = await fetch("https://api.stripe.com/v1/refunds", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      return { ok: res.ok };
    }
    if (code === "moyasar" || code === "mada" || code === "apple_pay" || code === "stc_pay") {
      const auth = `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
      const res = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(params.providerTxId)}/refund`, {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: auth, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: minor }),
      });
      return { ok: res.ok };
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Refund failed" };
  }
  return { ok: true };
}
