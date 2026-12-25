import { prisma } from "@/shared/db";
import { processAutomatedPayout } from "@/features/settings/server";
import type { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

type PayoutExistingRow = {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  status: string;
  user?: {
    payoutProfile?: { iban?: string | null; beneficiaryName?: string | null; bankName?: string | null } | null;
  } | null;
};

export async function runAdminAutoPayout(params: {
  existing: PayoutExistingRow;
  payoutId: string;
  t: ReturnType<typeof getAdminApiCopy>;
}): Promise<
  | { ok: true; nextStatus: string; automatedRef: string | null }
  | { ok: false; status: number; payload: { success: false; error: string } }
> {
  const { existing, payoutId, t } = params;
  const claim = await prisma.payoutRequest.updateMany({
    where: { id: payoutId, status: { in: ["PENDING", "APPROVED"] } },
    data: { status: "PROCESSING" },
  });
  if (claim.count === 0) {
    return { ok: false, status: 409, payload: { success: false, error: t.payoutClosedOrBusy } };
  }
  try {
    const autoRes = await processAutomatedPayout(existing, {
      iban: existing.user?.payoutProfile?.iban,
      beneficiaryName: existing.user?.payoutProfile?.beneficiaryName,
      bankName: existing.user?.payoutProfile?.bankName,
    });
    if (!autoRes.success || autoRes.status === "FAILED") {
      await prisma.payoutRequest
        .updateMany({ where: { id: payoutId, status: "PROCESSING" }, data: { status: existing.status } })
        .catch(() => {});
      return { ok: false, status: 400, payload: { success: false, error: autoRes.error || t.autoPayoutErr } };
    }
    return { ok: true, nextStatus: autoRes.status, automatedRef: autoRes.externalPayoutRef || null };
  } catch (autoErr) {
    await prisma.payoutRequest
      .updateMany({ where: { id: payoutId, status: "PROCESSING" }, data: { status: existing.status } })
      .catch(() => {});
    throw autoErr;
  }
}
