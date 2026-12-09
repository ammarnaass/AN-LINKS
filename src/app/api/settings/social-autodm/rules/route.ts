import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import {
  getUserAutoDmRules,
  createAutoDmRule,
  deleteAutoDmRule,
} from "@/features/social-commerce/server/social-autodm.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorizedAccess }, { status: 401 });
  }

  const rules = await getUserAutoDmRules(session.user.id);
  return NextResponse.json({ success: true, rules });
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
    const message = err instanceof Error ? err.message : t.invalidRequest;
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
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

  const { searchParams } = new URL(req.url);
  const ruleId = searchParams.get("id");
  if (!ruleId) {
    return NextResponse.json({ success: false, error: t.ruleIdReq }, { status: 400 });
  }

  await deleteAutoDmRule(session.user.id, ruleId);
  return NextResponse.json({ success: true });
}
