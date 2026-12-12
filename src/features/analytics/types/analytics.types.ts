export interface TimeSeriesPoint {
  date: string;
  count: number;
}

export interface AnalyticsSummary {
  rangeDays: number;
  totalViews: number;
  totalClicks: number;
  ctr: number;
  viewsSeries: TimeSeriesPoint[];
  clicksSeries: TimeSeriesPoint[];
  topLinks: { id: string; title: string; clicks: number }[];
}

export interface TopLinkPerformance {
  id: string;
  rank: number;
  title: string;
  badge: string;
  badgeColor: string;
  icon: string;
  iconColor: string;
  url: string;
  clicks: number;
  ctr: string;
  barWidth: string;
  barColor: string;
  clickShare: string;
  tag: string;
  tagColor: string;
}

export interface TrafficSourceItem {
  name: string;
  percentage: number;
  color: string;
  text: string;
}

export interface CountryItem {
  name: string;
  percentage: string;
  flag: string;
}

import type { CurrencyRevenueBucket } from "@/shared/lib/revenue-aggregation";

export interface UtmRevenueSource {
  source: string;
  revenue: number;
  orders: number;
}

export interface CreatorRevenueFunnel {
  grossRevenue: number;
  netRevenue: number;
  primaryCurrency?: string;
  currencyTotals?: CurrencyRevenueBucket[];
  paidOrdersCount: number;
  conversionRatePct: number;
  viewsGrowthPct: number;
  utmBreakdown: UtmRevenueSource[];
}

export interface UserAnalyticsSummary {
  totalViews: number;
  totalClicks: number;
  averageCtr: number;
  viewsGrowthPct?: number;
  clicksGrowthPct?: number;
  topLinkSharePct?: number;
  revenueFunnel?: CreatorRevenueFunnel;
  chartData: {
    date: string;
    views: number;
    clicks: number;
  }[];
  topLinks: {
    id: string;
    title: string;
    url: string;
    clicks: number;
    ctr: number;
  }[];
  trafficSources?: TrafficSourceItem[];
  countries?: CountryItem[];
  devices?: { name: string; percentage: number; count: number }[];
  utmClicks?: { source: string; clicks: number; percentage: number }[];
}

