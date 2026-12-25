import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE,
  validateAndProcessImage,
} from "@/shared/utils/image-processor";
import { uploadProcessedImage } from "@/shared/lib/storage";
import type { Locale } from "@/shared/i18n/types/i18n.types";

export const UPLOAD_MSG: Record<Locale, {
  auth: string;
  noFile: string;
  badType: string;
  tooLarge: string;
  badImage: string;
  failed: string;
  storageUnavailable: string;
}> = {
  ar: {
    auth: "يجب تسجيل الدخول لرفع الصور",
    noFile: "لم يتم اختيار أي ملف",
    badType: "نوع الملف غير مدعوم. يرجى رفع صورة بصيغة JPG أو PNG أو WebP",
    tooLarge: "الحد الأقصى لحجم الصورة هو 2 ميغابايت",
    badImage: "فشل التحقق من الصورة",
    failed: "حدث خطأ أثناء رفع الصورة",
    storageUnavailable: "خدمة تخزين الصور غير مهيأة حالياً على الخادم",
  },
  en: {
    auth: "Sign in required to upload images",
    noFile: "No file selected",
    badType: "Unsupported file type. Please upload JPG, PNG, or WebP",
    tooLarge: "Maximum image size is 2 MB",
    badImage: "Image validation failed",
    failed: "Failed to upload image",
    storageUnavailable: "Image storage service is not configured on the server",
  },
  fr: {
    auth: "Connexion requise pour importer des images",
    noFile: "Aucun fichier sélectionné",
    badType: "Format non pris en charge. Importez une image JPG, PNG ou WebP",
    tooLarge: "La taille maximale de l'image est de 2 Mo",
    badImage: "Échec de validation de l'image",
    failed: "Erreur lors de l'importation de l'image",
    storageUnavailable: "Le service de stockage d'images n'est pas configuré sur le serveur",
  },
};

export interface ImageUploadOutcome {
  status: number;
  payload: unknown;
}

/** Validate an uploaded image file, process it to webp, and persist it to storage. */
export async function processImageUpload(params: {
  file: File | null;
  rawPurpose: string | null;
  msg: typeof UPLOAD_MSG[Locale];
}): Promise<ImageUploadOutcome> {
  const { file, rawPurpose, msg } = params;
  if (!file) {
    return { status: 400, payload: { success: false, error: msg.noFile } };
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return { status: 400, payload: { success: false, error: msg.badType } };
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_FILE_SIZE) {
    return { status: 400, payload: { success: false, error: msg.tooLarge } };
  }

  const purpose =
    rawPurpose === "background"
      ? "background"
      : rawPurpose === "nfc_media"
        ? "nfc_media"
        : "avatar";
  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await validateAndProcessImage(buffer, file.type, purpose);
  if (!result.valid || !result.buffer) {
    return {
      status: 400,
      payload: { success: false, error: result.error || msg.badImage },
    };
  }

  const prefix =
    purpose === "background"
      ? "bg"
      : purpose === "nfc_media"
        ? "nfc-media"
        : "avatar";
  const filename = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(7)}.webp`;
  const uploaded = await uploadProcessedImage(result.buffer, filename, "image/webp");
  return {
    status: 200,
    payload: {
      success: true,
      url: uploaded.url,
      provider: uploaded.provider,
    },
  };
}
