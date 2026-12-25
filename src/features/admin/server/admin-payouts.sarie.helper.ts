import { prisma } from "@/shared/db";
import { dispatchInstantSariePayout } from "@/features/settings/server";
import type { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function handleAdminSarieDispatch(params: {
  payoutId: string;
  adminUserId: string;
  t: ReturnType<typeof getAdminApiCopy>;
}) {
  const { payoutId, adminUserId, t } = params;
  try {
    const result = await dispatchInstantSariePayout(payoutId);
    await prisma.financialAuditLog
      .create({
        data: {
          adminId: adminUserId,
          action: "PAYOUT_SARIE_DISPATCH",
          entity: "PayoutRequest",
          entityId: payoutId,
          details: { txRef: result.sarieTxRef, amount: result.amount },
        },
      })
      .catch(() => {});
    return { status: 200, payload: { success: true, payout: result } };
  } catch (sarieErr) {
    const msg = sarieErr instanceof Error ? sarieErr.message : t.sarieExecErr;
    return { status: 400, payload: { success: false, error: msg } };
  }
}
