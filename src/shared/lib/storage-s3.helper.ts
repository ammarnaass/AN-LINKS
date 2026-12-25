import crypto from "node:crypto";

export interface S3StorageConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  publicBaseUrl?: string;
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function signS3Request(opts: {
  method: "PUT" | "GET";
  targetUrl: URL;
  payloadHash: string;
  config: S3StorageConfig;
}) {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const canonicalHeaders = `host:${opts.targetUrl.host}\nx-amz-content-sha256:${opts.payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    opts.method,
    opts.targetUrl.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    opts.payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/${opts.config.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${opts.config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, opts.config.region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return {
    "x-amz-content-sha256": opts.payloadHash,
    "x-amz-date": amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${opts.config.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

/** Reads optional S3/Cloudflare R2 configuration from environment variables. */
export function getS3Config(): S3StorageConfig | null {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    endpoint: endpoint.replace(/\/$/, ""),
    bucket,
    accessKeyId,
    secretAccessKey,
    region: process.env.S3_REGION?.trim() || "auto",
    publicBaseUrl: process.env.S3_PUBLIC_URL?.trim().replace(/\/$/, ""),
  };
}

/** Uploads a buffer to an S3-compatible object store (Cloudflare R2 / AWS S3) using SigV4. */
export async function uploadToS3(
  buffer: Buffer,
  objectKey: string,
  contentType: string,
  config: S3StorageConfig
): Promise<string> {
  const targetUrl = new URL(`${config.endpoint}/${config.bucket}/${objectKey}`);
  const headers = signS3Request({
    method: "PUT",
    targetUrl,
    payloadHash: sha256Hex(buffer),
    config,
  });

  const res = await fetch(targetUrl.toString(), {
    method: "PUT",
    signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": contentType, ...headers },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    throw new Error(`S3 upload failed with HTTP ${res.status}`);
  }

  return config.publicBaseUrl
    ? `${config.publicBaseUrl}/${objectKey}`
    : targetUrl.toString();
}

/** Downloads a private object from S3/R2 using SigV4 GET. */
export async function downloadFromS3(
  objectKey: string,
  config: S3StorageConfig
): Promise<Buffer | null> {
  const targetUrl = new URL(`${config.endpoint}/${config.bucket}/${objectKey}`);
  const headers = signS3Request({
    method: "GET",
    targetUrl,
    payloadHash: sha256Hex(""),
    config,
  });
  const res = await fetch(targetUrl.toString(), {
    method: "GET",
    signal: AbortSignal.timeout(12000),
    headers,
  });
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}
