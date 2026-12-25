import fs from "node:fs/promises";
import path from "node:path";
import {
  type S3StorageConfig,
  downloadFromS3,
  getS3Config,
  uploadToS3,
} from "./storage-s3.helper";

import {
  isVercelBlobConfigured,
  uploadToVercelBlob,
} from "./storage-blob.helper";

export type { S3StorageConfig };
export { getS3Config, isVercelBlobConfigured, uploadToS3 };

export interface StorageUploadResult {
  url: string;
  provider: "s3" | "vercel-blob" | "local";
}

export class StorageNotConfiguredError extends Error {
  constructor(message = "التخزين السحابي S3/R2 غير مهيأ في بيئة الإنتاج") {
    super(message);
    this.name = "StorageNotConfiguredError";
  }
}

function assertS3ConfiguredInProduction(): void {
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
    throw new StorageNotConfiguredError("التخزين السحابي S3/R2 غير مهيأ في بيئة الإنتاج");
  }
}

/** Uploads an image to S3/R2, Vercel Blob, or falls back to local `public/uploads` in dev. */
export async function uploadProcessedImage(
  buffer: Buffer,
  filename: string,
  contentType = "image/webp"
): Promise<StorageUploadResult> {
  const s3Config = getS3Config();
  if (s3Config) {
    const url = await uploadToS3(buffer, `avatars/${filename}`, contentType, s3Config);
    return { url, provider: "s3" };
  }

  if (isVercelBlobConfigured()) {
    const url = await uploadToVercelBlob(buffer, `avatars/${filename}`, contentType);
    return { url, provider: "vercel-blob" };
  }

  assertS3ConfiguredInProduction();

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, filename), buffer);

  return { url: `/uploads/${filename}`, provider: "local" };
}

/** Uploads a private digital product file to S3/R2 or isolated local `storage/vault` directory. */
export async function uploadPrivateVaultObject(
  buffer: Buffer,
  objectKey: string,
  contentType: string
): Promise<void> {
  const s3Config = getS3Config();
  if (s3Config) {
    await uploadToS3(buffer, objectKey, contentType, s3Config);
    return;
  }

  assertS3ConfiguredInProduction();

  const vaultDir = path.join(process.cwd(), "storage", "vault");
  const fullPath = path.resolve(vaultDir, objectKey);
  if (!fullPath.startsWith(path.resolve(vaultDir))) {
    throw new Error("مسار ملف غير مسموح");
  }
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

/** Reads a private digital product file from S3/R2 (signed GET) or isolated local `storage/vault`. */
export async function readPrivateVaultObject(objectKey: string): Promise<Buffer | null> {
  const s3Config = getS3Config();
  if (s3Config) {
    return downloadFromS3(objectKey, s3Config);
  }

  assertS3ConfiguredInProduction();

  const vaultDir = path.resolve(process.cwd(), "storage", "vault");
  const fullPath = path.resolve(vaultDir, objectKey);
  if (!fullPath.startsWith(vaultDir)) return null;
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}
