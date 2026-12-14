import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getUserAutoDmRules,
  createAutoDmRule,
  deleteAutoDmRule,
} from "@/features/social-commerce/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeApiErrorResponse, safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const locale = resolveApiLocale(req);
  const t = getSettingsApiCopy(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorizedAccess }, { status: 401 });
  }

  try {
    const rules = await getUserAutoDmRules(session.user.id);
    return NextResponse.json({ success: true, rules });
  } catch (error) {
    return safeApiErrorResponse(error, t.invalidRequest, 500, "Social auto-dm GET error", locale);
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorizedAccess }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (body?.platform && body.platform !== "INSTAGRAM") {
      return NextResponse.json(
        {
          success: false,
          error: t.autoDmInstagramOnly,
        },
        { status: 400 }
      );
    }
    const rule = await createAutoDmRule(session.user.id, body);
    return NextResponse.json({ success: true, rule }, { status: 201 });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Social auto-dm POST error", resolveApiLocale(req));
  }
}

export async function DELETE(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorizedAccess }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const ruleId = searchParams.get("id");
    if (!ruleId) {
      return NextResponse.json({ success: false, error: t.ruleIdReq }, { status: 400 });
    }

    await deleteAutoDmRule(session.user.id, ruleId);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.invalidRequest, 400, "Social auto-dm DELETE error", resolveApiLocale(req));
  }
}
