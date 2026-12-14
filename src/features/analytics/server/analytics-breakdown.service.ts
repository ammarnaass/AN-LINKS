import { prisma } from "@/shared/db";
import {
  aggregateDeviceBreakdown,
  aggregateDeviceCounts,
  aggregateUtmClickBreakdown,
  aggregateUtmCounts,
  getDefaultCountries,
  getDefaultTrafficSources,
  summarizeCountries,
  summarizeTrafficSources,
  type DeviceBreakdownItem,
  type UtmClickBreakdownItem,
} from "./analytics-breakdown-math.helper";

export {
  aggregateDeviceBreakdown,
  aggregateUtmClickBreakdown,
  type DeviceBreakdownItem,
  type UtmClickBreakdownItem,
};

export async function aggregateAnalyticsBreakdowns(
  linkIds: string[],
  sinceDate: Date,
  options?: { includeFallback?: boolean }
) {
  const includeFallback = options?.includeFallback !== false;
  if (linkIds.length === 0) {
    return {
      trafficSources: includeFallback ? getDefaultTrafficSources() : [],
      countries: includeFallback ? getDefaultCountries() : [],
      devices: [] as DeviceBreakdownItem[],
      utmClicks: [] as UtmClickBreakdownItem[],
    };
  }

  const where = { linkId: { in: linkIds }, createdAt: { gte: sinceDate } };
  const [countryGroups, deviceGroups, refererGroups, utmGroups] = await Promise.all([
    prisma.linkClick.groupBy({
      by: ["country"],
      where,
      _count: { _all: true },
      orderBy: { _count: { country: "desc" } },
    }),
    prisma.linkClick.groupBy({
      by: ["device"],
      where,
      _count: { _all: true },
    }),
    prisma.linkClick.groupBy({
      by: ["referer"],
      where,
      _count: { _all: true },
    }),
    prisma.linkClick.groupBy({
      by: ["utmSource"],
      where: { ...where, utmSource: { not: null } },
      _count: { _all: true },
    }),
  ]);

  return {
    trafficSources: summarizeTrafficSources(refererGroups, includeFallback),
    countries: summarizeCountries(countryGroups, includeFallback),
    devices: aggregateDeviceCounts(deviceGroups.map((g) => ({ device: g.device, count: g._count._all }))),
    utmClicks: aggregateUtmCounts(utmGroups.map((g) => ({ utmSource: g.utmSource, count: g._count._all }))),
  };
}
