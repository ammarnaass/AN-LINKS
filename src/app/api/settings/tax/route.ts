import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  const profile = await prisma.profile.findUnique({
    where: { userId: session.user.id },
    select: { vatNumber: true },
  });
  return NextResponse.json({ success: true, vatNumber: profile?.vatNumber || "" });
}

export async function PUT(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const raw = typeof body?.vatNumber === "string" ? body.vatNumber.trim() : "";
  if (raw && !/^\d{15}$/.test(raw)) {
    return NextResponse.json({ success: false, error: t.taxVatFormatErr }, { status: 400 });
  }
  const updated = await prisma.profile.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id, displayName: session.user.name || "Creator", vatNumber: raw || null },
    update: { vatNumber: raw || null },
    select: { vatNumber: true },
  });
  return NextResponse.json({ success: true, vatNumber: updated.vatNumber || "" });
}
