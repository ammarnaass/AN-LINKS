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
    select: { vatNumber: true },
  });
  return NextResponse.json({ success: true, vatNumber: profile?.vatNumber || "" });
}

export async function PUT(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const raw = typeof body?.vatNumber === "string" ? body.vatNumber.trim() : "";
  if (raw && !/^\d{15}$/.test(raw)) {
    return NextResponse.json({ success: false, error: "الرقم الضريبي السعودي يتكون من 15 رقماً" }, { status: 400 });
  }
  const updated = await prisma.profile.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id, displayName: session.user.name || "مبدع", vatNumber: raw || null },
    update: { vatNumber: raw || null },
    select: { vatNumber: true },
  });
  return NextResponse.json({ success: true, vatNumber: updated.vatNumber || "" });
}
