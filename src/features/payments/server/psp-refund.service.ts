import { resolveLiveSecretKey } from "./psp-adapters.service";
import { MOYASAR_GATEWAYS } from "./psp-webhook-parsers.service";
import { resolveRefundTargetId } from "./psp-refund-target.helper";
import { fromMinorUnits, toMajorUnits, toMinorUnits } from "@/shared/lib/currency-units";

export { resolveRefundTargetId };

const UNSUPPORTED_REFUND_ERROR =
  "الاسترجاع الآلي غير مدعوم لهذه البوابة؛ نفّذ الاسترجاع يدوياً من لوحة البوابة أولاً";

export async function refundLivePspPayment(params: {
  gatewayCode: string;
  secretKeyEncrypted?: string | null;
  providerTxId: string;
  amount: number;
  currency?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const code = params.gatewayCode.toLowerCase();
  const isStripe = code === "stripe";
  const isMoyasar = MOYASAR_GATEWAYS.has(code);
  const isTap = code === "tap";
  const isTamara = code === "tamara";
  const isTabby = code === "tabby";

  if (!isStripe && !isMoyasar && !isTap && !isTamara && !isTabby) {
    return { ok: false, error: UNSUPPORTED_REFUND_ERROR };
  }

  const key = resolveLiveSecretKey(params.gatewayCode, params.secretKeyEncrypted);
  if (!key) {
    return { ok: false, error: "مفاتيح بوابة الدفع الحية غير مهيأة لتنفيذ الاسترجاع" };
  }

  const currency = (params.currency || "SAR").toUpperCase();
  try {
    const minor = toMinorUnits(params.amount, currency);
    const targetId = await resolveRefundTargetId(code, params.providerTxId, key);

    if (isStripe) {
      const body = new URLSearchParams({ payment_intent: targetId, amount: String(minor) });
      const res = await fetch("https://api.stripe.com/v1/refunds", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
      return res.ok ? { ok: true } : { ok: false, error: `Stripe refund failed (HTTP ${res.status})` };
    }

    if (isTap) {
      const res = await fetch("https://api.tap.company/v2/refunds", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          charge_id: targetId,
          amount: toMajorUnits(params.amount, currency),
          currency,
          reason: "requested_by_customer",
        }),
      });
      return res.ok ? { ok: true } : { ok: false, error: `Tap refund failed (HTTP ${res.status})` };
    }

    if (isTamara) {
      const res = await fetch(
        `https://api.tamara.co/payments/simplified-refund/${encodeURIComponent(targetId)}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(6000),
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            total_amount: { amount: toMajorUnits(params.amount, currency), currency },
            comment: "Customer refund",
          }),
        }
      );
      return res.ok ? { ok: true } : { ok: false, error: `Tamara refund failed (HTTP ${res.status})` };
    }

    if (isTabby) {
      const res = await fetch(
        `https://api.tabby.ai/api/v2/payments/${encodeURIComponent(targetId)}/refunds`,
        {
          method: "POST",
          signal: AbortSignal.timeout(6000),
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: fromMinorUnits(minor, currency) }),
        }
      );
      return res.ok ? { ok: true } : { ok: false, error: `Tabby refund failed (HTTP ${res.status})` };
    }

    const auth = `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
    const res = await fetch(
      `https://api.moyasar.com/v1/payments/${encodeURIComponent(targetId)}/refund`,
      {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: auth, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: minor }),
      }
    );
    return res.ok ? { ok: true } : { ok: false, error: `Moyasar refund failed (HTTP ${res.status})` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Refund failed" };
  }
}
