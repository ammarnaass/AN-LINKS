import fs from "node:fs/promises";
import path from "node:path";
import { getS3Config } from "@/shared/lib/storage";
import { isLocalOrPrivateOrigin } from "../utils/nfc-origin.utils";

const MAX_PROXY_BYTES = 5 * 1024 * 1024;

const EXT_TO_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const TRUSTED_OAUTH_AVATAR_HOSTS = new Set([
  "lh3.googleusercontent.com",
  "avatars.githubusercontent.com",
  "pbs.twimg.com",
  "cdn.discordapp.com",
]);

export type NfcAssetResult =
  | { ok: true; data: Buffer; contentType: string; byteLength: number }
  | { ok: false; status: number; error: string };

function isAllowedRemoteHost(hostname: string, requestHost: string): boolean {
  const cleanHost = hostname.toLowerCase();
  if (TRUSTED_OAUTH_AVATAR_HOSTS.has(cleanHost)) return true;
  if (cleanHost.endsWith(".public.blob.vercel-storage.com")) return true;
  const s3 = getS3Config();
  const candidates = [s3?.publicBaseUrl, s3?.endpoint].filter(Boolean) as string[];
  for (const base of candidates) {
    try {
      if (new URL(base).hostname.toLowerCase() === cleanHost) return true;
    } catch {
      // ignore invalid env URL
    }
  }
  return Boolean(requestHost && cleanHost === requestHost.toLowerCase());
}

async function loadLocalUploadAsset(rawUrl: string): Promise<NfcAssetResult> {
  const publicRoot = path.resolve(process.cwd(), "public");
  const uploadsRoot = path.resolve(publicRoot, "uploads");
  const targetFile = path.resolve(publicRoot, rawUrl.slice(1));
  if (!targetFile.startsWith(uploadsRoot + path.sep)) {
    return { ok: false, status: 403, error: "Forbidden path" };
  }
  const mime = EXT_TO_MIME[path.extname(targetFile).toLowerCase()];
  if (!mime) {
    return { ok: false, status: 415, error: "Unsupported image type" };
  }
  try {
    const data = await fs.readFile(targetFile);
    if (data.byteLength > MAX_PROXY_BYTES) {
      return { ok: false, status: 413, error: "Image too large" };
    }
    return { ok: true, data, contentType: mime, byteLength: data.byteLength };
  } catch {
    return { ok: false, status: 404, error: "Not found" };
  }
}

async function loadRemoteAsset(parsed: URL, requestHost: string): Promise<NfcAssetResult> {
  if (isLocalOrPrivateOrigin(parsed.origin) || !isAllowedRemoteHost(parsed.hostname, requestHost)) {
    return { ok: false, status: 403, error: "Disallowed origin" };
  }
  try {
    const upstream = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!upstream.ok) {
      return { ok: false, status: 502, error: "Upstream unavailable" };
    }
    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/") || contentType === "image/svg+xml") {
      return { ok: false, status: 415, error: "Unsupported upstream content" };
    }
    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_PROXY_BYTES) {
      return { ok: false, status: 413, error: "Image size out of bounds" };
    }
    const data = Buffer.from(buffer);
    return { ok: true, data, contentType, byteLength: data.byteLength };
  } catch {
    return { ok: false, status: 502, error: "Upstream fetch failed" };
  }
}

/** Safely loads a same-origin upload or allowlisted remote image for NFC asset export. */
export async function loadNfcAssetData(params: {
  rawUrl: string;
  requestHost: string;
}): Promise<NfcAssetResult> {
  const { rawUrl, requestHost } = params;
  if (!rawUrl || rawUrl.length > 1000) {
    return { ok: false, status: 400, error: "Invalid url" };
  }
  if (rawUrl.startsWith("/uploads/")) {
    return loadLocalUploadAsset(rawUrl);
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, status: 400, error: "Invalid url" };
  }
  return loadRemoteAsset(parsed, requestHost);
}
