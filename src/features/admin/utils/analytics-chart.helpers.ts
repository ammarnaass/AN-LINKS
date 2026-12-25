import type { AdminAnalyticsData } from "../types/admin.types";

export type AnalyticsChartPoint = AdminAnalyticsData["chartData"][number] & {
  x: number;
  y: number;
};

export interface AnalyticsChartGeometry {
  chartWidth: number;
  chartHeight: number;
  points: AnalyticsChartPoint[];
  pathD: string;
  areaD: string;
}

/** Computes SVG path geometry for the admin analytics revenue growth chart. */
export function buildAnalyticsChartGeometry(
  chartData: AdminAnalyticsData["chartData"]
): AnalyticsChartGeometry {
  const chartHeight = 160;
  const chartWidth = 600;
  const maxRevenue = Math.max(...chartData.map((d) => d.revenue), 100);
  const denom = Math.max(1, chartData.length - 1);

  const points: AnalyticsChartPoint[] = chartData.map((d, i) => {
    const x = chartData.length <= 1 ? chartWidth / 2 : (i / denom) * chartWidth;
    const y = chartHeight - (d.revenue / maxRevenue) * (chartHeight - 30);
    return { x, y, ...d };
  });

  const pathD = points.reduce((acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`), "");
  const areaD = points.length > 0 ? `${pathD} L ${points[points.length - 1].x} ${chartHeight} L ${points[0].x} ${chartHeight} Z` : "";

  return { chartWidth, chartHeight, points, pathD, areaD };
}
