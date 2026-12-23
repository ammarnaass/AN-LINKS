import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { getS3Config } from "@/shared/lib/storage";
import { isLocalOrPrivateOrigin } from "@/features/nfc-card/server";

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

function isAllowedRemoteHost(hostname: string, requestHost: string): boolean {
  const cleanHost = hostname.toLowerCase();
  if (TRUSTED_OAUTH_AVATAR_HOSTS.has(cleanHost)) return true;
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

/** Same-origin SSRF-guarded proxy hydrating NFC card photos/logos cleanly for 300 DPI export. */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawUrl = (request.nextUrl.searchParams.get("url") || "").trim();
  if (!rawUrl || rawUrl.length > 1000) {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (rawUrl.startsWith("/uploads/")) {
    const publicRoot = path.resolve(process.cwd(), "public");
    const uploadsRoot = path.resolve(publicRoot, "uploads");
    const targetFile = path.resolve(publicRoot, rawUrl.slice(1));
    if (!targetFile.startsWith(uploadsRoot + path.sep)) {
      return NextResponse.json({ error: "Forbidden path" }, { status: 403 });
    }
    const ext = path.extname(targetFile).toLowerCase();
    const mime = EXT_TO_MIME[ext];
    if (!mime) {
      return NextResponse.json({ error: "Unsupported image type" }, { status: 415 });
    }
    try {
      const data = await fs.readFile(targetFile);
      if (data.byteLength > MAX_PROXY_BYTES) {
        return NextResponse.json({ error: "Image too large" }, { status: 413 });
      }
      return new NextResponse(data, {
        status: 200,
        headers: {
          "Content-Type": mime,
          "Content-Length": String(data.byteLength),
          "Cache-Control": "private, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (
    isLocalOrPrivateOrigin(parsed.origin) ||
    !isAllowedRemoteHost(parsed.hostname, request.nextUrl.hostname)
  ) {
    return NextResponse.json({ error: "Disallowed origin" }, { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: "Upstream unavailable" }, { status: 502 });
    }
    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/") || contentType === "image/svg+xml") {
      return NextResponse.json({ error: "Unsupported upstream content" }, { status: 415 });
    }
    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_PROXY_BYTES) {
      return NextResponse.json({ error: "Image size out of bounds" }, { status: 413 });
    }
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Upstream fetch failed" }, { status: 502 });
  }
}
