import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { uploadDigitalVaultFile } from "@/features/products/server/digital-vault.service";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: "يرجى اختيار ملف أولاً" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadDigitalVaultFile({
      creatorId: session.user.id,
      buffer,
      originalName: file.name || "digital-asset",
      mimeType: file.type || "application/octet-stream",
    });

    return NextResponse.json({ success: true, ...uploaded });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "فشل رفع الملف الرقمي";
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
