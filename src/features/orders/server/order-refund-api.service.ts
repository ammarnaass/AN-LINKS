import { refundDigitalOrderByCreatorOrAdmin } from "./order-refund.service";

export interface OrderRefundOutcome {
  status: number;
  payload: unknown;
}

/** Refund a digital order on behalf of its creator/admin and map domain errors to HTTP statuses. */
export async function refundOrderForRequest(params: {
  orderId: string;
  actorUserId: string;
  isAdmin: boolean;
  body: unknown;
}): Promise<OrderRefundOutcome> {
  const { orderId, actorUserId, isAdmin, body } = params;
  const reason = typeof (body as { reason?: unknown })?.reason === "string"
    ? ((body as { reason: string }).reason).trim().slice(0, 300)
    : undefined;

  const result = await refundDigitalOrderByCreatorOrAdmin({
    orderId,
    actorUserId,
    isAdmin,
    reason,
  });

  if (!result.ok) {
    const status =
      result.error === "ORDER_NOT_FOUND"
        ? 404
        : result.error === "UNAUTHORIZED"
          ? 403
          : result.error === "ALREADY_REFUNDED" || result.error === "REFUND_IN_PROGRESS"
            ? 409
            : 400;
    return { status, payload: { success: false, error: result.error } };
  }

  return { status: 200, payload: { success: true, refundedAmount: result.refundedAmount } };
}
