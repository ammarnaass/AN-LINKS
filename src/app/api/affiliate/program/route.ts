import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getOrCreateAffiliateProgram,
  updateCreatorAffiliateProgram,
} from "@/features/affiliate/server";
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
    const updated = await updateCreatorAffiliateProgram(session.user.id, body);

    return NextResponse.json({
      success: true,
      program: updated,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t.affUpdateErr;
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
