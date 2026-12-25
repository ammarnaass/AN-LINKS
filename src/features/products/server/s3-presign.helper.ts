import crypto from "node:crypto";
import type { S3StorageConfig } from "@/shared/lib/storage";

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function createS3PresignedUrl(params: {
  method: "PUT" | "GET";
  objectKey: string;
  config: S3StorageConfig;
  contentType?: string;
  downloadFileName?: string;
  expiresSeconds?: number;
}): string {
  const { method, objectKey, config } = params;
  const expires = Math.min(Math.max(60, params.expiresSeconds ?? 300), 3600);
  const cleanKey = objectKey.replace(/^\/+/, "");
  const targetUrl = new URL(`${config.endpoint}/${config.bucket}/${cleanKey}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${config.region}/s3/aws4_request`;

  const queryPairs: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${config.accessKeyId}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ];

  if (method === "GET" && params.downloadFileName) {
    const safeAscii = params.downloadFileName.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_") || "download.bin";
    queryPairs.push(["response-content-disposition", `attachment; filename="${safeAscii}"`]);
  }
  if (method === "GET" && params.contentType) {
    queryPairs.push(["response-content-type", params.contentType]);
  }

  queryPairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const canonicalQuery = queryPairs
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");

  const canonicalHeaders = `host:${targetUrl.host}\n`;
  const canonicalRequest = [
    method,
    targetUrl.pathname,
    canonicalQuery,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const kSigning = hmacSha256(
    hmacSha256(hmacSha256(hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp), config.region), "s3"),
    "aws4_request"
  );
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return `${targetUrl.origin}${targetUrl.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
