import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { prisma } from "@/shared/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const profile = await prisma.profile.findUnique({
    where: { userId: session.user.id },
    select: { whatsappAlertsEnabled: true },
  });

  const configured = Boolean(
    process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() && process.env.WHATSAPP_ACCESS_TOKEN?.trim()
  );

  return NextResponse.json({
    success: true,
    whatsappAlertsEnabled: profile?.whatsappAlertsEnabled ?? false,
    configured,
  });
}

export async function PUT(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const enabled = Boolean(body?.whatsappAlertsEnabled);

  const updated = await prisma.profile.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      displayName: session.user.name || "صانع محتوى",
      whatsappAlertsEnabled: enabled,
    },
    update: { whatsappAlertsEnabled: enabled },
    select: { whatsappAlertsEnabled: true },
  });

  return NextResponse.json({
    success: true,
    whatsappAlertsEnabled: updated.whatsappAlertsEnabled,
  });
}
