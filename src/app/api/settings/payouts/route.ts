import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import {
  PasswordStepUpError,
  requirePasswordStepUp,
} from "@/features/auth/server/password-stepup.helper";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import {
  getPayoutProfile,
  updatePayoutProfile,
  getPayoutBalance,
  requestPayout,
  getPayoutHistory,
} from "@/features/settings/server/payouts.service";
import { getCreatorAffiliateSummary } from "@/features/affiliate/server/affiliate.service";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const [profile, balance, history, affiliate, userRecord] = await Promise.all([
      getPayoutProfile(session.user.id),
      getPayoutBalance(session.user.id),
      getPayoutHistory(session.user.id),
      getCreatorAffiliateSummary(session.user.id),
      prisma.user?.findUnique?.({
        where: { id: session.user.id },
        select: { passwordHash: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        profile,
        balance,
        history,
        affiliate,
        hasPassword: Boolean(userRecord?.passwordHash),
      },
    });
  } catch (err: unknown) {
    return safeApiErrorResponse(err, "فشل جلب بيانات تحصيل الأرباح", 500, "Settings payouts GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "settings_payouts",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "صيغة الطلب غير صالحة" }, { status: 400 });
    }
    const { action, iban, beneficiaryName, amount, currentPassword } = body;

    if (action === "update-iban") {
      const existingProfile = await getPayoutProfile(session.user.id);
      const cleanIncomingIban =
        typeof iban === "string" ? iban.replace(/\s+/g, "").toUpperCase() : "";
      if (!existingProfile?.iban || existingProfile.iban !== cleanIncomingIban) {
        await requirePasswordStepUp(session.user.id, currentPassword);
      }
      const updated = await updatePayoutProfile(session.user.id, iban, beneficiaryName);
      return NextResponse.json({ success: true, data: updated, message: "تم حفظ بيانات الحساب البنكي بنجاح" });
    }

    if (action === "withdraw") {
      const payout = await requestPayout(session.user.id, Number(amount));
      return NextResponse.json({ success: true, data: payout, message: "تم إرسال طلب السحب بنجاح وهو قيد المعالجة" });
    }

    return NextResponse.json({ success: false, error: "إجراء غير صالح" }, { status: 400 });
  } catch (err: unknown) {
    const status = err instanceof PasswordStepUpError ? err.status : 400;
    const msg = err instanceof Error ? err.message : "فشل معالجة طلب تحصيل الأرباح";
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
