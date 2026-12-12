import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import type { UpdateLinkInput } from "@/features/links";
import { deleteLinkAndReindex, updateLinkById } from "@/features/links/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const { id } = await params;
    const body: UpdateLinkInput = await request.json();
    const res = await updateLinkById(id, session.user.id, body, locale);
    if (!res.ok) return NextResponse.json({ success: false, error: res.error }, { status: res.status });
    return NextResponse.json({ success: true, link: res.link });
  } catch (error) {
    console.error("Patch link error:", error);
    return NextResponse.json({ success: false, error: t.linkUpdateErr }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveApiLocale(request);
  const t = getStudioApiCopy(locale);

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const { id } = await params;
    const res = await deleteLinkAndReindex(id, session.user.id, locale);
    if (!res.ok) return NextResponse.json({ success: false, error: res.error }, { status: res.status });
    return NextResponse.json({ success: true, message: res.message, id: res.id });
  } catch (error) {
    console.error("Delete link error:", error);
    return NextResponse.json({ success: false, error: t.linkDeleteErr }, { status: 500 });
  }
}
