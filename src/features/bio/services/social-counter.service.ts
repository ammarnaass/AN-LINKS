export type SupportedSocialPlatform =
  | "youtube"
  | "github"
  | "twitter"
  | "x"
  | "tiktok"
  | "instagram";

export interface SocialCounterResult {
  platform: SupportedSocialPlatform;
  handle: string;
  count: number;
  available: boolean;
  formattedAr: string;
  formattedEn: string;
  cached: boolean;
  isSimulated: boolean;
  fetchedAt: Date;
}

interface CacheEntry {
  count: number;
  available: boolean;
  isSimulated: boolean;
  expiresAt: number;
}

const counterCache = new Map<string, CacheEntry>();
const DEFAULT_TTL_MS = 15 * 60 * 1000;
const SAFE_HANDLE_REGEX = /^[a-zA-Z0-9._-]{1,64}$/;

export function formatSocialCountEn(count: number): string {
  if (count >= 1_000_000) return (count / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (count >= 1_000) return (count / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return count.toString();
}

export function formatSocialCountArabic(count: number, platform: SupportedSocialPlatform): string {
  const numStr = formatSocialCountEn(count);
  return platform === "youtube" ? `${numStr} مشترك` : `${numStr} متابع`;
}

export function clearSocialCounterCache(): void {
  counterCache.clear();
}

async function fetchLivePlatformCount(platform: SupportedSocialPlatform, handle: string): Promise<number | null> {
  if (!SAFE_HANDLE_REGEX.test(handle)) return null;

  if (platform === "github" && /^[a-zA-Z0-9-]{1,39}$/.test(handle)) {
    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(handle)}`,
        {
          headers: { Accept: "application/vnd.github+json", "User-Agent": "ANLinks-SocialCounter/1.0" },
          signal: AbortSignal.timeout(3000),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const followers = Number(json?.followers);
        if (Number.isFinite(followers) && followers >= 0) return followers;
      }
    } catch {
      return null;
    }
  }

  const ytKey = process.env.YOUTUBE_API_KEY?.trim();
  if (platform === "youtube" && ytKey && process.env.NODE_ENV !== "test") {
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(handle)}&key=${encodeURIComponent(ytKey)}`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (res.ok) {
        const json = await res.json();
        const subCount = Number(json?.items?.[0]?.statistics?.subscriberCount);
        if (Number.isFinite(subCount) && subCount >= 0) return subCount;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function fetchSocialCounter(
  platform: SupportedSocialPlatform,
  rawHandle: string,
  ttlMs = DEFAULT_TTL_MS
): Promise<SocialCounterResult> {
  const handle = rawHandle.trim().replace(/^@/, "").toLowerCase();
  const cacheKey = `${platform}:${handle}`;
  const now = Date.now();

  const cached = counterCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return {
      platform,
      handle,
      count: cached.count,
      available: cached.available,
      formattedAr: cached.available ? formatSocialCountArabic(cached.count, platform) : "",
      formattedEn: cached.available ? formatSocialCountEn(cached.count) : "",
      cached: true,
      isSimulated: cached.isSimulated,
      fetchedAt: new Date(now),
    };
  }

  const liveCount = await fetchLivePlatformCount(platform, handle);
  const available = liveCount !== null;
  const count = liveCount ?? 0;
  const isSimulated = false;

  counterCache.set(cacheKey, { count, available, isSimulated, expiresAt: now + ttlMs });

  return {
    platform,
    handle,
    count,
    available,
    formattedAr: available ? formatSocialCountArabic(count, platform) : "",
    formattedEn: available ? formatSocialCountEn(count) : "",
    cached: false,
    isSimulated,
    fetchedAt: new Date(now),
  };
}
