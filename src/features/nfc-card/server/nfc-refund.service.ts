import { prisma } from "@/shared/db";
import { refundLivePspPayment } from "@/features/payments/server";
import { isSyntheticLocalTxId } from "@/features/payments/server/psp-refund-guard.helper";
import { formatNfcOrderDTO } from "./nfc-fulfillment.helper";
import { NfcOrderDTO } from "../types/nfc-orders.types";

const REFUNDABLE_NFC_STATUSES = new Set(["PAID_PENDING_PRINT", "PRINTED", "IN_TRANSIT"]);

export class NfcRefundError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function refundNfcOrderByAdmin(
  orderId: string,
  adminUserId: string,
  reason = "Admin NFC card refund"
): Promise<{ order: NfcOrderDTO }> {
  const existing = await prisma.nfcCardOrder.findUnique({ where: { id: orderId } });
  if (!existing) throw new NfcRefundError("طلب بطاقة NFC غير موجود", 404);
  if (existing.status === "REFUNDED") throw new NfcRefundError("تم استرداد الطلب مسبقاً", 400);
  if (existing.status === "REFUND_PENDING") {
    throw new NfcRefundError("عملية الاسترداد قيد التنفيذ بالفعل", 409);
  }
  if (!REFUNDABLE_NFC_STATUSES.has(existing.status)) {
    throw new NfcRefundError("لا يمكن استرداد طلب بهذه الحالة", 400);
  }

  let gatewayCode = "";
  let secretKeyEncrypted: string | null | undefined;
  let gatewayIsTestMode = false;
  let rawTx = existing.paymentTxId || "";

  if (!existing.isSandbox && existing.amountTotal > 0) {
    const invoice = await prisma.financialInvoice?.findFirst?.({
      where: { clientReferenceId: `nfc:${orderId}` },
      select: { gatewayCode: true, gatewayTxId: true },
    });
    gatewayCode = (
      (existing as { gatewayCode?: string | null }).gatewayCode ||
      invoice?.gatewayCode ||
      ""
    ).toLowerCase();

    if (!gatewayCode || gatewayCode === "psp") {
      throw new NfcRefundError("بوابة الدفع الخاصة بهذا الطلب غير محددة للاسترداد الآلي", 400);
    }

    const pg = await prisma.paymentGateway?.findUnique?.({
      where: { code: gatewayCode },
      select: { isTestMode: true, secretKeyEncrypted: true },
    });
    gatewayIsTestMode = Boolean(pg?.isTestMode);
    secretKeyEncrypted = pg?.secretKeyEncrypted;
    rawTx = rawTx || invoice?.gatewayTxId || "";
  }

  const claimed = await prisma.nfcCardOrder.updateMany({
    where: { id: orderId, status: existing.status },
    data: { status: "REFUND_PENDING" },
  });
  if (claimed.count === 0) {
    throw new NfcRefundError("الطلب قيد التحديث حالياً؛ أعد المحاولة", 409);
  }

  const shouldSkipLivePsp =
    existing.isSandbox ||
    existing.amountTotal <= 0 ||
    gatewayIsTestMode ||
    isSyntheticLocalTxId({
      gatewayCode,
      gatewayTxId: rawTx,
      clientReferenceId: existing.clientReferenceId,
    });

  if (!shouldSkipLivePsp) {
    const refundRes = await refundLivePspPayment({
      gatewayCode,
      secretKeyEncrypted,
      providerTxId: rawTx,
      amount: existing.amountTotal,
      currency: existing.currency || "SAR",
    });
    if (!refundRes.ok) {
      await prisma.nfcCardOrder.updateMany({
        where: { id: orderId, status: "REFUND_PENDING" },
        data: { status: existing.status },
      });
      throw new NfcRefundError(refundRes.error || "تعذر تنفيذ استرداد البطاقة لدى بوابة الدفع", 502);
    }
  }

  await prisma.nfcCardOrder.updateMany({
    where: { id: orderId, status: "REFUND_PENDING" },
    data: { status: "REFUNDED" },
  });
  await prisma.financialInvoice?.updateMany?.({
    where: { clientReferenceId: `nfc:${orderId}`, status: "PAID" },
    data: { status: "REFUNDED" },
  });
  await Promise.resolve(
    prisma.financialAuditLog?.create?.({
      data: {
        adminId: adminUserId,
        action: "REFUND_NFC_ORDER",
        entity: "NfcCardOrder",
        entityId: orderId,
        details: { previousStatus: existing.status, reason },
      },
    })
  ).catch((err: unknown) => console.error("NFC refund audit log error:", err));

  const updated = (await prisma.nfcCardOrder.findUnique({ where: { id: orderId } })) ?? {
    ...existing,
    status: "REFUNDED" as const,
  };
  return { order: formatNfcOrderDTO({ ...updated, status: "REFUNDED" }) };
}
