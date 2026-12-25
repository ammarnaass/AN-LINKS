import { prisma } from "@/shared/db";
import { dispatchNfcOrderStatusEmail } from "./nfc-status-email.helper";
import { nfcOrderError } from "./nfc-error-messages";
import type { NfcOrderDTO, NfcOrderStatus } from "../types/nfc-orders.types";
import { formatNfcOrderDTO, VALID_NFC_ORDER_STATUSES } from "./nfc-fulfillment.helper";
import { assertNfcOrderStatusTransition, resolveTrackingUpdate } from "./nfc-order-status.helper";

export async function listAdminNfcOrders(statusFilter?: string, page = 1, limit = 50) {
  const normalized = statusFilter ? statusFilter.trim().toUpperCase() : "ALL";
  if (normalized && normalized !== "ALL" && !VALID_NFC_ORDER_STATUSES.has(normalized as NfcOrderStatus)) {
    throw nfcOrderError("INVALID_STATUS_FILTER");
  }
  const where = normalized && normalized !== "ALL" ? { status: normalized as NfcOrderStatus } : {};
  const safeLimit = Math.min(Math.max(1, Math.floor(limit || 50)), 100);
  const safePage = Math.max(1, Math.floor(page || 1));

  const [rows, total] = await Promise.all([
    prisma.nfcCardOrder.findMany({
      where,
      include: { user: { select: { id: true, username: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: safeLimit,
      skip: (safePage - 1) * safeLimit,
    }),
    prisma.nfcCardOrder.count({ where }),
  ]);

  return {
    orders: rows.map((row) => ({
      ...formatNfcOrderDTO(row),
      username: row.user?.username || "",
      userEmail: row.user?.email || "",
    })),
    total,
    page: safePage,
    limit: safeLimit,
  };
}

export async function updateNfcOrderStatusByAdmin(
  orderId: string,
  data: { status?: NfcOrderStatus; trackingNumber?: string | null; trackingUrl?: string | null }
): Promise<NfcOrderDTO> {
  const existing = await prisma.nfcCardOrder.findUnique({ where: { id: orderId } });
  if (!existing) throw nfcOrderError("NOT_FOUND");
  if (data.status && !VALID_NFC_ORDER_STATUSES.has(data.status)) throw nfcOrderError("INVALID_STATUS");

  const nextStatus = data.status || existing.status;
  assertNfcOrderStatusTransition(existing.status as NfcOrderStatus, nextStatus as NfcOrderStatus);

  const now = new Date();
  const { trackingNumber, trackingUrl } = resolveTrackingUpdate(existing, data);

  const updateData = {
    status: nextStatus,
    trackingNumber,
    trackingUrl,
    shippedAt: nextStatus === "IN_TRANSIT" && !existing.shippedAt ? now : undefined,
    deliveredAt: nextStatus === "DELIVERED" && !existing.deliveredAt ? now : undefined,
  };

  const claimed =
    typeof (prisma.nfcCardOrder as unknown as { updateMany?: unknown })?.updateMany === "function"
      ? await prisma.nfcCardOrder.updateMany({
          where: { id: orderId, status: existing.status },
          data: updateData,
        })
      : undefined;

  let updated;
  if (claimed !== undefined) {
    if (claimed.count === 0) throw nfcOrderError("CONCURRENT_CONFLICT");
    updated = await prisma.nfcCardOrder.findUnique({
      where: { id: orderId },
      include: { user: { select: { email: true, preferredLocale: true } } },
    });
  } else {
    updated = await prisma.nfcCardOrder.update({ where: { id: orderId }, data: updateData });
  }
  if (!updated) throw nfcOrderError("NOT_FOUND");

  const dto = formatNfcOrderDTO(updated);
  const recipientUser = (updated as { user?: { email?: string | null; preferredLocale?: string | null } }).user;
  if (
    nextStatus !== existing.status &&
    (nextStatus === "PRINTED" || nextStatus === "IN_TRANSIT" || nextStatus === "DELIVERED") &&
    recipientUser?.email
  ) {
    dispatchNfcOrderStatusEmail({
      email: recipientUser.email,
      preferredLocale: recipientUser.preferredLocale,
      status: nextStatus,
      dto,
    });
  }

  return dto;
}
