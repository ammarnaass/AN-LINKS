import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const status = body.status === "UNSUBSCRIBED" ? "UNSUBSCRIBED" : "ACTIVE";

    const existing = await prisma.creatorSubscriber.findFirst({
      where: { id, creatorId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: t.subscriberNotFound }, { status: 404 });
    }

    const updated = await prisma.creatorSubscriber.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({ success: true, subscriber: updated });
  } catch (error) {
    console.error("Update subscriber error:", error);
    return NextResponse.json({ success: false, error: t.subscriberUpdateErr }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(request));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const { id } = await params;
    const existing = await prisma.creatorSubscriber.findFirst({
      where: { id, creatorId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: t.subscriberNotFound }, { status: 404 });
    }

    await prisma.creatorSubscriber.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: t.subscriberDeletedOk });
  } catch (error) {
    console.error("Delete subscriber error:", error);
    return NextResponse.json({ success: false, error: t.subscriberDeleteErr }, { status: 500 });
  }
}
