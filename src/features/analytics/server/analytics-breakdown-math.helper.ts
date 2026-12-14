import { TrafficSourceItem, CountryItem } from "../types/analytics.types";

const COUNTRY_NAMES: Record<string, { name: string; flag: string }> = {
  SA: { name: "المملكة العربية السعودية", flag: "🇸🇦" },
  AE: { name: "الإمارات العربية المتحدة", flag: "🇦🇪" },
  KW: { name: "الكويت", flag: "🇰🇼" },
  QA: { name: "قطر", flag: "🇶🇦" },
  BH: { name: "البحرين", flag: "🇧🇭" },
  OM: { name: "عمان", flag: "🇴🇲" },
  EG: { name: "مصر", flag: "🇪🇬" },
  DZ: { name: "الجزائر", flag: "🇩🇿" },
  MA: { name: "المغرب", flag: "🇲🇦" },
  IQ: { name: "العراق", flag: "🇮🇶" },
  JO: { name: "الأردن", flag: "🇯🇴" },
  US: { name: "الولايات المتحدة", flag: "🇺🇸" },
  GB: { name: "المملكة المتحدة", flag: "🇬🇧" },
};

export interface DeviceBreakdownItem {
  name: string;
  percentage: number;
  count: number;
}

const DEVICE_LABELS: Record<string, string> = {
  mobile: "هواتف ذكية",
  desktop: "أجهزة مكتبية",
  tablet: "أجهزة لوحية",
};

export function aggregateDeviceCounts(
  groups: Array<{ device?: string | null; count: number }>
): DeviceBreakdownItem[] {
  const total = groups.reduce((sum, g) => sum + g.count, 0);
  if (total === 0) return [];

  const counts = new Map<string, number>();
  for (const g of groups) {
    const raw = (g.device || "desktop").trim().toLowerCase();
    const key = DEVICE_LABELS[raw]
      ? raw
      : raw.includes("mob")
        ? "mobile"
        : raw.includes("tab")
          ? "tablet"
          : "desktop";
    counts.set(key, (counts.get(key) || 0) + g.count);
  }

  return Array.from(counts.entries())
    .map(([key, count]) => ({
      name: DEVICE_LABELS[key] || "أخرى",
      percentage: Math.round((count / total) * 100),
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

/** Computes real percentage shares for visitor devices without inventing fallback metrics. */
export function aggregateDeviceBreakdown(
  clicks: Array<{ device?: string | null }>
): DeviceBreakdownItem[] {
  return aggregateDeviceCounts(clicks.map((c) => ({ device: c.device, count: 1 })));
}

export interface UtmClickBreakdownItem {
  source: string;
  clicks: number;
  percentage: number;
}

export function aggregateUtmCounts(
  groups: Array<{ utmSource?: string | null; count: number }>
): UtmClickBreakdownItem[] {
  const counts = new Map<string, number>();
  let total = 0;

  for (const g of groups) {
    const src = g.utmSource?.trim();
    if (!src) continue;
    counts.set(src, (counts.get(src) || 0) + g.count);
    total += g.count;
  }

  if (total === 0) return [];

  return Array.from(counts.entries())
    .map(([source, clickCount]) => ({
      source,
      clicks: clickCount,
      percentage: Math.round((clickCount / total) * 100),
    }))
    .sort((a, b) => b.clicks - a.clicks);
}

/** Aggregates LinkClick.utmSource campaign tags without synthesizing fallback sources. */
export function aggregateUtmClickBreakdown(
  clicks: Array<{ utmSource?: string | null }>
): UtmClickBreakdownItem[] {
  return aggregateUtmCounts(clicks.map((c) => ({ utmSource: c.utmSource, count: 1 })));
}

export function getDefaultTrafficSources(): TrafficSourceItem[] {
  return [
    { name: "زيارات مباشرة (Direct)", percentage: 70, color: "bg-primary", text: "text-primary" },
    { name: "إنستغرام (Instagram)", percentage: 18, color: "bg-secondary", text: "text-secondary" },
    { name: "تويتر / إكس (X)", percentage: 12, color: "bg-tertiary", text: "text-tertiary" },
  ];
}

export function getDefaultCountries(): CountryItem[] {
  return [
    { name: "المملكة العربية السعودية", percentage: "75%", flag: "🇸🇦" },
    { name: "الإمارات العربية المتحدة", percentage: "15%", flag: "🇦🇪" },
    { name: "الكويت", percentage: "10%", flag: "🇰🇼" },
  ];
}

export function summarizeCountries(
  countryGroups: Array<{ country: string | null; _count: { _all: number } }>,
  includeFallback: boolean
): CountryItem[] {
  const countryCounts = new Map<string, number>();
  let totalClicks = 0;
  for (const cg of countryGroups) {
    const code = (cg.country || "UNKNOWN").toUpperCase();
    const count = cg._count._all;
    countryCounts.set(code, (countryCounts.get(code) || 0) + count);
    totalClicks += count;
  }
  if (totalClicks <= 0 || countryCounts.size === 0) {
    return includeFallback ? getDefaultCountries() : [];
  }
  return Array.from(countryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([code, count]) => {
      const meta = COUNTRY_NAMES[code] || { name: code, flag: "🌍" };
      const pct = Math.min(100, Math.round((count / totalClicks) * 100));
      return { name: meta.name, percentage: `${pct}%`, flag: meta.flag };
    });
}

export function summarizeTrafficSources(
  refererGroups: Array<{ referer: string | null; _count: { _all: number } }>,
  includeFallback: boolean
): TrafficSourceItem[] {
  let total = 0, direct = 0, instagram = 0, twitter = 0, tiktok = 0, other = 0;
  for (const rg of refererGroups) {
    const count = rg._count._all;
    total += count;
    const ref = (rg.referer || "").toLowerCase();
    if (!ref || ref === "direct" || ref.includes("localhost")) direct += count;
    else if (ref.includes("instagram")) instagram += count;
    else if (ref.includes("t.co") || ref.includes("twitter") || ref.includes("x.com")) twitter += count;
    else if (ref.includes("tiktok")) tiktok += count;
    else other += count;
  }
  if (total <= 0) return includeFallback ? getDefaultTrafficSources() : [];
  return [
    { name: "زيارات مباشرة (Direct)", percentage: Math.round((direct / total) * 100), color: "bg-primary", text: "text-primary" },
    { name: "إنستغرام (Instagram)", percentage: Math.round((instagram / total) * 100), color: "bg-secondary", text: "text-secondary" },
    { name: "تويتر / إكس (X)", percentage: Math.round((twitter / total) * 100), color: "bg-tertiary", text: "text-tertiary" },
    { name: "تيك توك (TikTok)", percentage: Math.round((tiktok / total) * 100), color: "bg-amber-400", text: "text-amber-400" },
    { name: "مصادر أخرى (Other)", percentage: Math.round((other / total) * 100), color: "bg-blue-400", text: "text-blue-400" },
  ].filter((s) => s.percentage > 0);
}
