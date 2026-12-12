import { prisma } from "@/shared/db";
import { refundLivePspPayment } from "./psp-refund.service";

/** Checks whether a transaction reference is synthetic/local rather than a live PSP payment ID. */
export function isSyntheticLocalTxId(record: {
  gatewayTxId?: string | null;
  paymentId?: string | null;
  clientReferenceId?: string | null;
  gatewayCode?: string | null;
}): boolean {
  const txId = (record.gatewayTxId ?? record.paymentId)?.trim();
  if (!txId) return true;
  if (record.clientReferenceId && txId === record.clientReferenceId.trim()) return true;
  if (record.gatewayCode?.toLowerCase() === "free") return true;
  if (/^(tx_(sandbox|sub|test|mock|free)_|ord_)/i.test(txId)) return true;
  if (/^pay_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(txId)) return true;
  if (record.gatewayCode && txId.startsWith(`tx_${record.gatewayCode.toLowerCase()}_`)) return true;
  return false;
}

/** Executes a live PSP refund when the payment is non-sandbox and backed by a live gateway tx. */
export async function executePspRefundIfLive(params: {
  isSandbox: boolean;
  gatewayCode?: string | null;
  gatewayTxId?: string | null;
  paymentId?: string | null;
  clientReferenceId?: string | null;
  amount: number;
  currency?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (params.isSandbox || params.amount <= 0) return { ok: true };
  const gatewayCode = params.gatewayCode?.trim() || "";
  const providerTxId = (params.gatewayTxId ?? params.paymentId)?.trim() || "";
  if (!gatewayCode || !providerTxId || isSyntheticLocalTxId(params)) return { ok: true };

  const pg = await prisma.paymentGateway?.findUnique?.({
    where: { code: gatewayCode },
    select: { isTestMode: true, secretKeyEncrypted: true },
  });
  if (pg?.isTestMode) return { ok: true };

  return refundLivePspPayment({
    gatewayCode,
    secretKeyEncrypted: pg?.secretKeyEncrypted,
    providerTxId,
    amount: params.amount,
    ...(params.currency && params.currency.toUpperCase() !== "SAR" ? { currency: params.currency } : {}),
  });
}
