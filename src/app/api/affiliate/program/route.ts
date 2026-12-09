import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { getOrCreateAffiliateProgram } from "@/features/affiliate/server/creator-affiliate.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  const program = await getOrCreateAffiliateProgram(session.user.id);
  return NextResponse.json({ success: true, program });
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getStudioApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const program = await getOrCreateAffiliateProgram(session.user.id);

    const rawRate = Number(body.defaultCommissionRate);
    const rawCookieDays = Number(body.cookieDurationDays);

    const updated = await prisma.creatorAffiliateProgram.update({
      where: { id: program.id },
      data: {
        isEnabled: body.isEnabled !== undefined ? Boolean(body.isEnabled) : program.isEnabled,
        defaultCommissionRate:
          body.defaultCommissionRate !== undefined && Number.isFinite(rawRate)
            ? Math.max(1, Math.min(90, rawRate))
            : program.defaultCommissionRate,
        cookieDurationDays:
          body.cookieDurationDays !== undefined && Number.isFinite(rawCookieDays)
            ? Math.max(1, Math.min(180, rawCookieDays))
            : program.cookieDurationDays,
        allowSelfReferrals:
          body.allowSelfReferrals !== undefined
            ? Boolean(body.allowSelfReferrals)
            : program.allowSelfReferrals,
      },
    });

    return NextResponse.json({
      success: true,
      program: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t.affUpdateErr;
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
