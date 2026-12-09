import type { NextConfig } from "next";

// Ensure DATABASE_URL is set in environments (like Vercel with Prisma Console)
// where it might be provided under DATABASE_URL_POOLED, POSTGRES_URL, or PRISMA_DATABASE_URL
if (!process.env.DATABASE_URL) {
  const fallback =
    process.env.DATABASE_URL_POOLED ||
    process.env.POSTGRES_URL ||
    process.env.PRISMA_DATABASE_URL;
  if (fallback) {
    process.env.DATABASE_URL = fallback;
  }
}

type RemoteImagePattern = {
  protocol: "https" | "http";
  hostname: string;
  port?: string;
};

const STATIC_TRUSTED_IMAGE_HOSTS = [
  "lh3.googleusercontent.com",
  "avatars.githubusercontent.com",
  "cdn.discordapp.com",
  "images.unsplash.com",
  "*.public.blob.vercel-storage.com",
] as const;

const DYNAMIC_IMAGE_ENV_KEYS = [
  "S3_PUBLIC_URL",
  "R2_PUBLIC_URL",
  "NEXT_PUBLIC_STORAGE_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXTAUTH_URL",
] as const;

export function buildAllowedImageRemotePatterns(
  env: NodeJS.ProcessEnv = process.env
): RemoteImagePattern[] {
  const seen = new Set<string>();
  const patterns: RemoteImagePattern[] = [];

  const addPattern = (protocol: "https" | "http", hostname: string, port?: string) => {
    const key = `${protocol}://${hostname}${port ? `:${port}` : ""}`;
    if (!hostname || hostname === "*" || hostname === "**" || seen.has(key)) return;
    seen.add(key);
    patterns.push(port ? { protocol, hostname, port } : { protocol, hostname });
  };

  for (const host of STATIC_TRUSTED_IMAGE_HOSTS) {
    addPattern("https", host);
  }

  for (const envKey of DYNAMIC_IMAGE_ENV_KEYS) {
    const rawUrl = env[envKey]?.trim();
    if (!rawUrl) continue;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        addPattern(
          parsed.protocol === "http:" ? "http" : "https",
          parsed.hostname,
          parsed.port || undefined
        );
      }
    } catch {
      // Ignore malformed env URLs during config resolution
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  images: {
    remotePatterns: buildAllowedImageRemotePatterns(),
  },
};

export default nextConfig;
