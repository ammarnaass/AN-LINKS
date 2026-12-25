import { put } from "@vercel/blob";

/** Checks whether Vercel Blob read/write credentials are configured. */
export function isVercelBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

/** Uploads a public image buffer to Vercel Blob and returns its CDN URL. */
export async function uploadToVercelBlob(
  buffer: Buffer,
  objectKey: string,
  contentType = "image/webp"
): Promise<string> {
  const blob = await put(objectKey, buffer, {
    access: "public",
    contentType,
    addRandomSuffix: true,
  });
  return blob.url;
}
