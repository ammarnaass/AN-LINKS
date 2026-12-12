import crypto from "node:crypto";
import path from "node:path";
import {
  getS3Config,
  readPrivateVaultObject,
  uploadPrivateVaultObject,
} from "@/shared/lib/storage";
import { createS3PresignedUrl } from "@/shared/lib/s3-presign.helper";

export {
  createSignedDownloadToken,
  verifySignedDownloadToken,
  createSignedDownloadUrl,
  createSignedGuideUrl,
  resolveDigitalDeliveryUrl,
} from "@/shared/server";

const MAX_VAULT_BYTES = 25 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "audio/mpeg",
  "audio/mp4",
  "video/mp4",
  "video/webm",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]);

export function validateDigitalAssetFile(
  mimeType: string,
  byteLength: number
): { valid: boolean; error?: string } {
  const cleanMime = mimeType.split(";")[0].trim().toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
    return { valid: false, error: "نوع الملف غير مدعوم (يدعم PDF, ZIP, MP3, MP4, DOCX, الصور)" };
  }
  if (!Number.isFinite(byteLength) || byteLength <= 0 || byteLength > MAX_VAULT_BYTES) {
    return { valid: false, error: "حجم الملف يجب ألا يتجاوز 25 ميجابايت" };
  }
  return { valid: true };
}

export function buildVaultObjectMeta(creatorId: string, originalName: string, mimeType: string) {
  const safeExt = path.extname(originalName || "").replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10) || ".bin";
  const safeBase = path.basename(originalName || "asset", path.extname(originalName || "")).slice(0, 60);
  const objectKey = `vault/${creatorId}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`;
  return {
    vaultAssetKey: objectKey,
    vaultFileName: `${safeBase || "file"}${safeExt}`,
    vaultContentType: mimeType.split(";")[0].trim().toLowerCase(),
  };
}

export function createDigitalVaultPresignedUpload(params: {
  creatorId: string;
  originalName: string;
  mimeType: string;
  byteLength: number;
}) {
  const check = validateDigitalAssetFile(params.mimeType, params.byteLength);
  if (!check.valid) throw new Error(check.error);
  const s3Config = getS3Config();
  if (!s3Config) return null;
  const meta = buildVaultObjectMeta(params.creatorId, params.originalName, params.mimeType);
  const uploadUrl = createS3PresignedUrl({
    method: "PUT",
    objectKey: meta.vaultAssetKey,
    config: s3Config,
    contentType: meta.vaultContentType,
    expiresSeconds: 300,
  });
  return { ...meta, uploadUrl };
}

export function createDigitalVaultPresignedDownloadUrl(params: {
  objectKey: string;
  fileName?: string | null;
  contentType?: string | null;
}): string | null {
  const s3Config = getS3Config();
  if (!s3Config) return null;
  return createS3PresignedUrl({
    method: "GET",
    objectKey: params.objectKey,
    config: s3Config,
    downloadFileName: params.fileName || undefined,
    contentType: params.contentType || undefined,
    expiresSeconds: 300,
  });
}

export async function uploadDigitalVaultFile(params: {
  creatorId: string;
  buffer: Buffer;
  originalName: string;
  mimeType: string;
}) {
  const check = validateDigitalAssetFile(params.mimeType, params.buffer.byteLength);
  if (!check.valid) throw new Error(check.error);
  const meta = buildVaultObjectMeta(params.creatorId, params.originalName, params.mimeType);
  await uploadPrivateVaultObject(params.buffer, meta.vaultAssetKey, params.mimeType);
  return meta;
}

export async function readDigitalVaultFile(vaultAssetKey: string): Promise<Buffer | null> {
  return readPrivateVaultObject(vaultAssetKey);
}
