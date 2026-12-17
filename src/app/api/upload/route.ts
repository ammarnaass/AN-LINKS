import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE, validateAndProcessImage } from "@/shared/utils/image-processor";
import { uploadProcessedImage } from "@/shared/lib/storage";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { LOCALE_COOKIE_NAME } from "@/shared/i18n/constants/locales";
import { resolveRequestLocale } from "@/shared/i18n/utils/accent-contrast";
import type { Locale } from "@/shared/i18n/types/i18n.types";

const UPLOAD_MSG: Record<Locale, {
  auth: string; noFile: string; badType: string; tooLarge: string; badImage: string; failed: string;
}> = {
  ar: {
    auth: "يجب تسجيل الدخول لرفع الصور",
    noFile: "لم يتم اختيار أي ملف",
    badType: "نوع الملف غير مدعوم. يرجى رفع صورة بصيغة JPG أو PNG أو WebP",
    tooLarge: "الحد الأقصى لحجم الصورة هو 2 ميغابايت",
    badImage: "فشل التحقق من الصورة",
    failed: "حدث خطأ أثناء رفع الصورة",
  },
  en: {
    auth: "Sign in required to upload images",
    noFile: "No file selected",
    badType: "Unsupported file type. Please upload JPG, PNG, or WebP",
    tooLarge: "Maximum image size is 2 MB",
    badImage: "Image validation failed",
    failed: "Failed to upload image",
  },
  fr: {
    auth: "Connexion requise pour importer des images",
    noFile: "Aucun fichier sélectionné",
    badType: "Format non pris en charge. Importez une image JPG, PNG ou WebP",
    tooLarge: "La taille maximale de l'image est de 2 Mo",
    badImage: "Échec de validation de l'image",
    failed: "Erreur lors de l'importation de l'image",
  },
};

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const locale = resolveRequestLocale(request.cookies.get(LOCALE_COOKIE_NAME)?.value, request.headers.get("accept-language"));
  const msg = UPLOAD_MSG[locale];

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: msg.auth }, { status: 401 });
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
      return NextResponse.json({ success: false, error: msg.noFile }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json({ success: false, error: msg.badType }, { status: 400 });
    }

    if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ success: false, error: msg.tooLarge }, { status: 400 });
    }

    const rawPurpose = request.nextUrl.searchParams.get("purpose");
    const purpose =
      rawPurpose === "background"
        ? "background"
        : rawPurpose === "nfc_media"
          ? "nfc_media"
          : "avatar";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await validateAndProcessImage(buffer, file.type, purpose);
    if (!result.valid || !result.buffer) {
      return NextResponse.json(
        { success: false, error: result.error || msg.badImage },
        { status: 400 }
      );
    }

    const prefix =
      purpose === "background"
        ? "bg"
        : purpose === "nfc_media"
          ? "nfc-media"
          : "avatar";
    const filename = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(7)}.webp`;
    const uploaded = await uploadProcessedImage(result.buffer, filename, "image/webp");

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      provider: uploaded.provider,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ success: false, error: msg.failed }, { status: 500 });
  }
}

