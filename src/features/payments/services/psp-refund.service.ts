import { resolveLiveSecretKey } from "./psp-adapters.service";

const UNSUPPORTED_REFUND_ERROR =
  "الاسترجاع الآلي غير مدعوم لهذه البوابة؛ نفّذ الاسترجاع يدوياً من لوحة البوابة أولاً";

const MOYASAR_GATEWAYS = new Set(["moyasar", "mada", "apple_pay", "stc_pay"]);

export async function refundLivePspPayment(params: {
  gatewayCode: string;
  secretKeyEncrypted?: string | null;
  providerTxId: string;
  amount: number;
}): Promise<{ ok: boolean; error?: string }> {
  const code = params.gatewayCode.toLowerCase();
  const isStripe = code === "stripe";
  const isMoyasar = MOYASAR_GATEWAYS.has(code);

  if (!isStripe && !isMoyasar) {
    return { ok: false, error: UNSUPPORTED_REFUND_ERROR };
  }

  const key = resolveLiveSecretKey(params.gatewayCode, params.secretKeyEncrypted);
  if (!key) {
    return { ok: false, error: "مفاتيح بوابة الدفع الحية غير مهيأة لتنفيذ الاسترجاع" };
  }

  const minor = Math.round(params.amount * 100);
  try {
    if (isStripe) {
      const body = new URLSearchParams({
        payment_intent: params.providerTxId,
        amount: String(minor),
      });
      const res = await fetch("https://api.stripe.com/v1/refunds", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
      return res.ok
        ? { ok: true }
        : { ok: false, error: `Stripe refund failed (HTTP ${res.status})` };
    }

    const auth = `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
    const res = await fetch(
      `https://api.moyasar.com/v1/payments/${encodeURIComponent(params.providerTxId)}/refund`,
      {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: auth, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: minor }),
      }
    );
    return res.ok
      ? { ok: true }
      : { ok: false, error: `Moyasar refund failed (HTTP ${res.status})` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Refund failed" };
  }
}
