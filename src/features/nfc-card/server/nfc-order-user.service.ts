import { prisma } from "@/shared/db";
import { nfcOrderError } from "./nfc-error-messages";
import type { NfcOrderDTO } from "../types/nfc-orders.types";
import { formatNfcOrderDTO } from "./nfc-fulfillment.helper";

export async function getUserNfcOrders(userId: string): Promise<NfcOrderDTO[]> {
  const orders = await prisma.nfcCardOrder.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return orders.map(formatNfcOrderDTO);
}

export async function cancelPendingNfcOrderByUser(userId: string, orderId: string): Promise<NfcOrderDTO> {
  const existing = await prisma.nfcCardOrder.findFirst({ where: { id: orderId, userId } });
  if (!existing) throw nfcOrderError("NOT_FOUND");
  if (existing.status !== "PENDING_PAYMENT") throw nfcOrderError("CANCEL_NON_PENDING");

  const claimed =
    typeof (prisma.nfcCardOrder as unknown as { updateMany?: unknown })?.updateMany === "function"
      ? await prisma.nfcCardOrder.updateMany({
          where: { id: existing.id, userId, status: "PENDING_PAYMENT" },
          data: { status: "CANCELLED" },
        })
      : undefined;
  if (claimed !== undefined) {
    if (claimed.count === 0) throw nfcOrderError("CONCURRENT_CONFLICT");
    return formatNfcOrderDTO({ ...existing, status: "CANCELLED" });
  }
  const updated = await prisma.nfcCardOrder.update({ where: { id: existing.id }, data: { status: "CANCELLED" } });
  return formatNfcOrderDTO(updated);
}
