import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  uploadDigitalVaultFile,
  validateDigitalAssetFile,
} from "@/features/products/server/digital-vault.service";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
  }

  const limited = await enforceRateLimitAsync(
    req,
    "vault_upload",
    { maxAttempts: 15, windowMs: 10 * 60 * 1000 },
    session.user.id
  );
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: "يرجى اختيار ملف أولاً" }, { status: 400 });
    }

    const mimeType = file.type || "application/octet-stream";
    const preCheck = validateDigitalAssetFile(mimeType, file.size);
    if (!preCheck.valid) {
      return NextResponse.json({ success: false, error: preCheck.error }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadDigitalVaultFile({
      creatorId: session.user.id,
      buffer,
      originalName: file.name || "digital-asset",
      mimeType,
    });

    return NextResponse.json({ success: true, ...uploaded });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "فشل رفع الملف الرقمي";
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
