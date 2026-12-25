export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
  "REFUND_PENDING",
  "REFUNDED",
];

export function isOptionAllowed(currentStatus: string, targetStatus: string): boolean {
  if (targetStatus === currentStatus) return true;
  if (currentStatus === "PENDING_PAYMENT") return targetStatus === "CANCELLED";
  if (currentStatus === "PAID_PENDING_PRINT") return targetStatus === "PRINTED";
  if (currentStatus === "PRINTED") return targetStatus === "IN_TRANSIT";
  if (currentStatus === "IN_TRANSIT") return targetStatus === "DELIVERED";
  return false;
}
