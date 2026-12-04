import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE, validateAndProcessImage } from "@/shared/utils/image-processor";
import { uploadProcessedImage } from "@/shared/lib/storage";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: "يجب تسجيل الدخول لرفع الصور" },
        { status: 401 }
      );
    }

    const limited = await enforceRateLimitAsync(
      request,
      "image_upload",
      { maxAttempts: 20, windowMs: 10 * 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "لم يتم اختيار أي ملف" },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: "نوع الملف غير مدعوم. يرجى رفع صورة بصيغة JPG أو PNG أو WebP" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "الحد الأقصى لحجم الصورة هو 2 ميغابايت" },
        { status: 400 }
      );
    }

    const purpose = request.nextUrl.searchParams.get("purpose") === "background" ? "background" : "avatar";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await validateAndProcessImage(buffer, file.type, purpose);
    if (!result.valid || !result.buffer) {
      return NextResponse.json(
        { success: false, error: result.error || "فشل التحقق من الصورة" },
        { status: 400 }
      );
    }

    const prefix = purpose === "background" ? "bg" : "avatar";
    const filename = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(7)}.webp`;
    const uploaded = await uploadProcessedImage(result.buffer, filename, "image/webp");

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      provider: uploaded.provider,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { success: false, error: "حدث خطأ أثناء رفع الصورة" },
      { status: 500 }
    );
  }
}

