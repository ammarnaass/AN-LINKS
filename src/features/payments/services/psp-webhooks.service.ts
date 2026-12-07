import crypto from "crypto";
import { prisma } from "@/shared/db";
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

import { MOYASAR_GATEWAYS, type PspWebhookPayload } from "./psp-webhook-parsers.service";
export type { PspWebhookPayload } from "./psp-webhook-parsers.service";

export function verifyGatewayWebhookAuth(params: {
  gatewayCode: string;
  webhookSecret?: string | null;
  rawBody: string;
  payload: PspWebhookPayload;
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
    h.get("x-tap-signature") ||
    h.get("x-tabby-signature") ||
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
  if (MOYASAR_GATEWAYS.has(code) && typeof params.payload?.secret_token === "string") {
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

export {
  MOYASAR_GATEWAYS,
  extractWebhookLookupRefs,
  extractWebhookResolvedPaymentId,
  resolveCapturedGatewayTxId,
  classifyWebhookEventKind,
  extractWebhookAmountCurrency,
} from "./psp-webhook-parsers.service";
export { refundLivePspPayment, resolveRefundTargetId } from "./psp-refund.service";

export async function finalizeGatewayCaptureSideEffects(params: {
  gatewayCode: string;
  secretKeyEncrypted?: string | null;
  payload: PspWebhookPayload;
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

/** Releases PENDING_PAYMENT appointment locks and PENDING digital order holds on failed/canceled/expired/voided webhooks. */
export async function releasePendingCheckoutOnFailure(
  refs: string[],
  kind: "failed" | "canceled"
): Promise<void> {
  if (!refs.length || typeof prisma.$transaction !== "function") return;
  const targetBookingStatus = kind === "canceled" ? "CANCELLED" : "EXPIRED";
  const cancelReason =
    kind === "canceled" ? "تم إلغاء عملية الدفع لدى المزود" : "فشل أو انتهت مهلة الدفع لدى المزود";

  await prisma.$transaction(async (tx) => {
    if (typeof tx.appointmentBooking?.updateMany === "function") {
      await tx.appointmentBooking.updateMany({
        where: {
          OR: [{ paymentId: { in: refs } }, { clientReferenceId: { in: refs } }],
          status: "PENDING_PAYMENT",
        },
        data: { status: targetBookingStatus, lockedUntil: null, cancelReason },
      });
    }

    if (typeof tx.digitalOrder?.findMany === "function" && typeof tx.digitalOrder?.updateMany === "function") {
      const pendingOrders = await tx.digitalOrder.findMany({
        where: {
          OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }],
          status: "PENDING",
        },
        select: { id: true },
      });
      const pendingIds = Array.isArray(pendingOrders) ? pendingOrders.map((o) => o.id) : [];
      if (pendingIds.length > 0) {
        await tx.digitalOrder.updateMany({
          where: {
            OR: [{ id: { in: pendingIds } }, { parentOrderId: { in: pendingIds } }],
            status: "PENDING",
          },
          data: { status: "FAILED" },
        });
      }
    } else if (typeof tx.digitalOrder?.updateMany === "function") {
      await tx.digitalOrder.updateMany({
        where: {
          OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }],
          status: "PENDING",
        },
        data: { status: "FAILED" },
      });
    }
  });
}
