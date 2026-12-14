import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getOrCreateAffiliateProgram,
  updateCreatorAffiliateProgram,
} from "@/features/affiliate/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getStudioApiCopy(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  try {
    const program = await getOrCreateAffiliateProgram(session.user.id);
    return NextResponse.json({ success: true, program });
  } catch (error) {
    return safeApiErrorResponse(error, t.affUpdateErr, 500, "Affiliate program GET error", locale);
  }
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
    const updated = await updateCreatorAffiliateProgram(session.user.id, body);

    return NextResponse.json({
      success: true,
      program: updated,
    });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.affUpdateErr, 400, "Affiliate program POST error", resolveApiLocale(req));
  }
}
